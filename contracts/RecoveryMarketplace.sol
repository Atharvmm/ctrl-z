// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IPurchaseToken {
    function verifyOwnership(uint256 tokenId, address account) external view returns (bool);
    function isTransferable(uint256 tokenId) external view returns (bool);
    function expiresAt(uint256 tokenId) external view returns (uint64);
    function marketTransfer(address from, address to, uint256 tokenId) external;
}

/// @title RecoveryMarketplace
/// @notice Locks a transferable access pass, takes a single accepted offer, and settles payment.
///         The seller receives the price minus the broker fee. The pass cannot be listed twice
///         because this contract holds it until settlement or cancellation.
contract RecoveryMarketplace is ReentrancyGuard {
    enum ListingStatus {
        None,
        Active,
        Accepted,
        Funded,
        Settled,
        Cancelled
    }

    struct Listing {
        uint256 tokenId;
        address seller;
        address buyer;
        uint256 minPrice;
        uint256 price;
        uint256 acceptedOfferId;
        uint64 expiresAt;
        ListingStatus status;
        bool transferConfirmed;
    }

    struct Offer {
        uint256 listingId;
        address buyer;
        uint256 price;
        uint64 expiresAt;
        bool active;
    }

    IPurchaseToken public immutable token;
    address public immutable broker;
    uint256 public immutable feeBps;

    uint256 public nextListingId = 1;
    uint256 public nextOfferId = 1;
    mapping(uint256 => Listing) private _listings;
    mapping(uint256 => Offer) private _offers;

    event ListingCreated(
        uint256 indexed listingId,
        uint256 indexed tokenId,
        address indexed seller,
        uint256 minPrice,
        uint64 expiresAt
    );
    event OfferSubmitted(uint256 indexed listingId, uint256 indexed offerId, address indexed buyer, uint256 price);
    event OfferAccepted(uint256 indexed listingId, uint256 indexed offerId, uint256 price);
    event ResaleFunded(uint256 indexed listingId, address indexed buyer, uint256 price);
    event TransferConfirmed(uint256 indexed listingId);
    event ResaleSettled(
        uint256 indexed listingId,
        address indexed seller,
        address indexed buyer,
        uint256 sellerAmount,
        uint256 brokerFee
    );
    event SaleCancelled(uint256 indexed listingId);

    error ZeroAddress();
    error ZeroPrice();
    error FeeTooHigh();
    error BadExpiry();
    error UnknownListing();
    error UnknownOffer();
    error InvalidStatus();
    error NotSeller();
    error NotBuyer();
    error BelowMinimum();
    error OfferExpired();
    error OfferMismatch();
    error WrongAmount();
    error NotExpired();
    error NotTransferable();
    error AccessExpired();
    error TransferUnconfirmed();
    error TransferFailed();

    constructor(address tokenAddress, address brokerAddress, uint256 brokerFeeBps) {
        if (tokenAddress == address(0) || brokerAddress == address(0)) revert ZeroAddress();
        if (brokerFeeBps > 1_000) revert FeeTooHigh();
        token = IPurchaseToken(tokenAddress);
        broker = brokerAddress;
        feeBps = brokerFeeBps;
    }

    function getListing(uint256 id) external view returns (Listing memory) {
        if (_listings[id].status == ListingStatus.None) revert UnknownListing();
        return _listings[id];
    }

    function getOffer(uint256 id) external view returns (Offer memory) {
        if (_offers[id].listingId == 0) revert UnknownOffer();
        return _offers[id];
    }

    function createListing(uint256 tokenId, uint256 minPrice, uint64 expiresAt) external returns (uint256 id) {
        if (minPrice == 0) revert ZeroPrice();
        if (expiresAt <= block.timestamp) revert BadExpiry();
        if (!token.verifyOwnership(tokenId, msg.sender)) revert NotTransferable();
        if (!token.isTransferable(tokenId)) revert NotTransferable();
        if (expiresAt >= token.expiresAt(tokenId)) revert BadExpiry();

        token.marketTransfer(msg.sender, address(this), tokenId);

        id = nextListingId++;
        Listing storage listing = _listings[id];
        listing.tokenId = tokenId;
        listing.seller = msg.sender;
        listing.minPrice = minPrice;
        listing.expiresAt = expiresAt;
        listing.status = ListingStatus.Active;
        emit ListingCreated(id, tokenId, msg.sender, minPrice, expiresAt);
    }

    function submitOffer(uint256 listingId, uint256 price, uint64 expiresAt) external returns (uint256 offerId) {
        Listing storage listing = _listings[listingId];
        if (listing.status != ListingStatus.Active) revert InvalidStatus();
        if (block.timestamp > listing.expiresAt) revert BadExpiry();
        if (msg.sender == listing.seller) revert NotBuyer();
        if (price == 0) revert ZeroPrice();
        if (expiresAt <= block.timestamp) revert BadExpiry();

        offerId = nextOfferId++;
        _offers[offerId] = Offer({
            listingId: listingId,
            buyer: msg.sender,
            price: price,
            expiresAt: expiresAt,
            active: true
        });
        emit OfferSubmitted(listingId, offerId, msg.sender, price);
    }

    function acceptOffer(uint256 listingId, uint256 offerId) external {
        Listing storage listing = _listings[listingId];
        Offer storage offer = _offers[offerId];
        if (listing.status != ListingStatus.Active) revert InvalidStatus();
        if (msg.sender != listing.seller) revert NotSeller();
        if (block.timestamp > listing.expiresAt) revert BadExpiry();
        if (offer.listingId != listingId || !offer.active) revert OfferMismatch();
        if (block.timestamp > offer.expiresAt) revert OfferExpired();
        if (offer.price < listing.minPrice) revert BelowMinimum();

        listing.status = ListingStatus.Accepted;
        listing.acceptedOfferId = offerId;
        listing.buyer = offer.buyer;
        listing.price = offer.price;
        offer.active = false;
        emit OfferAccepted(listingId, offerId, offer.price);
    }

    function fundResale(uint256 listingId) external payable nonReentrant {
        Listing storage listing = _listings[listingId];
        if (listing.status != ListingStatus.Accepted) revert InvalidStatus();
        if (msg.sender != listing.buyer) revert NotBuyer();
        if (msg.value != listing.price) revert WrongAmount();
        if (block.timestamp > listing.expiresAt) revert BadExpiry();

        listing.status = ListingStatus.Funded;
        emit ResaleFunded(listingId, msg.sender, msg.value);
    }

    /// @notice Records that the seller accepts delivery of the pass to the buyer.
    ///         Settlement still performs the ownership change, so a confirmation alone cannot double-sell.
    function confirmTransfer(uint256 listingId) external {
        Listing storage listing = _listings[listingId];
        if (listing.status != ListingStatus.Funded) revert InvalidStatus();
        if (msg.sender != listing.seller && msg.sender != listing.buyer) revert NotSeller();
        if (block.timestamp > listing.expiresAt) revert BadExpiry();
        listing.transferConfirmed = true;
        emit TransferConfirmed(listingId);
    }

    function settleResale(uint256 listingId) external nonReentrant {
        Listing storage listing = _listings[listingId];
        if (listing.status != ListingStatus.Funded) revert InvalidStatus();
        if (block.timestamp >= token.expiresAt(listing.tokenId)) revert AccessExpired();
        if (block.timestamp > listing.expiresAt) revert BadExpiry();
        if (!listing.transferConfirmed) revert TransferUnconfirmed();

        uint256 price = listing.price;
        uint256 brokerFee = (price * feeBps) / 10_000;
        uint256 sellerAmount = price - brokerFee;
        address seller = listing.seller;
        address buyer = listing.buyer;
        uint256 tokenId = listing.tokenId;

        listing.status = ListingStatus.Settled;
        token.marketTransfer(address(this), buyer, tokenId);

        (bool sellerPaid, ) = seller.call{value: sellerAmount}("");
        if (!sellerPaid) revert TransferFailed();
        if (brokerFee > 0) {
            (bool brokerPaid, ) = broker.call{value: brokerFee}("");
            if (!brokerPaid) revert TransferFailed();
        }

        emit ResaleSettled(listingId, seller, buyer, sellerAmount, brokerFee);
    }

    function cancelExpiredSale(uint256 listingId) external nonReentrant {
        Listing storage listing = _listings[listingId];
        ListingStatus status = listing.status;
        if (status != ListingStatus.Active && status != ListingStatus.Accepted && status != ListingStatus.Funded) {
            revert InvalidStatus();
        }
        if (block.timestamp <= listing.expiresAt) revert NotExpired();

        address seller = listing.seller;
        address buyer = listing.buyer;
        uint256 price = listing.price;
        uint256 tokenId = listing.tokenId;
        bool funded = status == ListingStatus.Funded;

        listing.status = ListingStatus.Cancelled;
        token.marketTransfer(address(this), seller, tokenId);

        if (funded) {
            (bool ok, ) = buyer.call{value: price}("");
            if (!ok) revert TransferFailed();
        }
        emit SaleCancelled(listingId);
    }
}
