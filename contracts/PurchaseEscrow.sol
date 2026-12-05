// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title PurchaseEscrow
/// @notice Holds a buyer's payment until the merchant delivers, or returns it when the deadline passes.
/// @dev Refunds and releases are permissionless once the conditions are met. An agent can submit the
///      transaction, but this contract — not the agent — decides whether the money moves.
contract PurchaseEscrow is ReentrancyGuard {
    enum Status {
        None,
        Created,
        Funded,
        Delivered,
        Disputed,
        Refunded,
        Released
    }

    struct Purchase {
        address customer;
        address merchant;
        uint256 amount;
        uint64 deadline;
        uint64 createdAt;
        uint64 settledAt;
        bytes32 conditionsHash;
        bytes32 evidenceHash;
        Status status;
        string productRef;
    }

    uint256 public nextId = 1;
    mapping(uint256 => Purchase) private _purchases;

    event PurchaseCreated(
        uint256 indexed id,
        address indexed customer,
        address indexed merchant,
        uint256 amount,
        uint64 deadline,
        string productRef
    );
    event PurchaseFunded(uint256 indexed id, address indexed payer, uint256 amount);
    event DeliveryConfirmed(uint256 indexed id, bytes32 evidenceHash);
    event DisputeRaised(uint256 indexed id, address indexed customer);
    event RefundClaimed(uint256 indexed id, address indexed customer, uint256 amount);
    event PaymentReleased(uint256 indexed id, address indexed merchant, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error DeadlineNotFuture();
    error UnknownPurchase();
    error InvalidStatus();
    error NotCustomer();
    error NotMerchant();
    error WrongAmount();
    error DeadlinePassed();
    error DeadlineNotReached();
    error TransferFailed();

    function getPurchase(uint256 id) external view returns (Purchase memory) {
        if (_purchases[id].status == Status.None) revert UnknownPurchase();
        return _purchases[id];
    }

    function createPurchase(
        address merchant,
        uint256 amount,
        uint64 deadline,
        bytes32 conditionsHash,
        string calldata productRef
    ) external returns (uint256 id) {
        if (merchant == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (deadline <= block.timestamp) revert DeadlineNotFuture();

        id = nextId++;
        Purchase storage purchase = _purchases[id];
        purchase.customer = msg.sender;
        purchase.merchant = merchant;
        purchase.amount = amount;
        purchase.deadline = deadline;
        purchase.createdAt = uint64(block.timestamp);
        purchase.conditionsHash = conditionsHash;
        purchase.status = Status.Created;
        purchase.productRef = productRef;

        emit PurchaseCreated(id, msg.sender, merchant, amount, deadline, productRef);
    }

    function fundPurchase(uint256 id) external payable nonReentrant {
        Purchase storage purchase = _purchases[id];
        if (purchase.status != Status.Created) revert InvalidStatus();
        if (msg.sender != purchase.customer) revert NotCustomer();
        if (msg.value != purchase.amount) revert WrongAmount();
        if (block.timestamp > purchase.deadline) revert DeadlinePassed();

        purchase.status = Status.Funded;
        emit PurchaseFunded(id, msg.sender, msg.value);
    }

    function confirmDelivery(uint256 id, bytes32 evidenceHash) external {
        Purchase storage purchase = _purchases[id];
        if (purchase.status != Status.Funded && purchase.status != Status.Disputed) revert InvalidStatus();
        if (msg.sender != purchase.merchant) revert NotMerchant();

        purchase.status = Status.Delivered;
        purchase.evidenceHash = evidenceHash;
        emit DeliveryConfirmed(id, evidenceHash);
    }

    function raiseDispute(uint256 id) external {
        Purchase storage purchase = _purchases[id];
        if (purchase.status != Status.Funded) revert InvalidStatus();
        if (msg.sender != purchase.customer) revert NotCustomer();

        purchase.status = Status.Disputed;
        emit DisputeRaised(id, msg.sender);
    }

    /// @notice Returns the full amount to the customer when the deadline has passed without delivery.
    ///         Anyone may submit this transaction. The caller is not paid.
    function claimTimeoutRefund(uint256 id) external nonReentrant {
        Purchase storage purchase = _purchases[id];
        if (purchase.status != Status.Funded && purchase.status != Status.Disputed) revert InvalidStatus();
        if (block.timestamp <= purchase.deadline) revert DeadlineNotReached();

        uint256 amount = purchase.amount;
        address customer = purchase.customer;
        purchase.status = Status.Refunded;
        purchase.settledAt = uint64(block.timestamp);

        (bool ok, ) = customer.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit RefundClaimed(id, customer, amount);
    }

    /// @notice Pays the merchant after delivery has been confirmed. Anyone may submit it.
    function releasePayment(uint256 id) external nonReentrant {
        Purchase storage purchase = _purchases[id];
        if (purchase.status != Status.Delivered) revert InvalidStatus();

        uint256 amount = purchase.amount;
        address merchant = purchase.merchant;
        purchase.status = Status.Released;
        purchase.settledAt = uint64(block.timestamp);

        (bool ok, ) = merchant.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit PaymentReleased(id, merchant, amount);
    }
}
