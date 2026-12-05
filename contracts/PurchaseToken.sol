// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title PurchaseToken
/// @notice A restricted access pass. Merchants mint it, and it moves only when the pass is
///         transferable and the recovery marketplace (or the current holder) initiates the move.
contract PurchaseToken is ERC721, Ownable {
    struct Entitlement {
        address merchant;
        uint64 issuedAt;
        uint64 expiresAt;
        bool revoked;
        bool transferable;
        string productRef;
    }

    uint256 public nextId = 1;
    address public marketplace;
    mapping(address => bool) public merchants;
    mapping(uint256 => Entitlement) private _entitlements;
    mapping(uint256 => string) private _uris;

    event MerchantUpdated(address indexed merchant, bool allowed);
    event MarketplaceUpdated(address indexed marketplace);
    event EntitlementIssued(
        uint256 indexed tokenId,
        address indexed to,
        address indexed merchant,
        uint64 expiresAt,
        bool transferable,
        string productRef
    );
    event TransferAuthorized(uint256 indexed tokenId, address indexed merchant);
    event EntitlementRevoked(uint256 indexed tokenId, address indexed merchant);

    error ZeroAddress();
    error NotMerchant();
    error NotMarketplace();
    error UnknownToken();
    error BadExpiry();
    error Revoked();
    error Expired();
    error NotTransferable();
    error Unauthorized();

    constructor(address initialOwner) ERC721("RECLAIM Access", "ACCESS") Ownable(initialOwner) {}

    function setMerchant(address merchant, bool allowed) external onlyOwner {
        if (merchant == address(0)) revert ZeroAddress();
        merchants[merchant] = allowed;
        emit MerchantUpdated(merchant, allowed);
    }

    function setMarketplace(address nextMarketplace) external onlyOwner {
        if (nextMarketplace == address(0)) revert ZeroAddress();
        marketplace = nextMarketplace;
        emit MarketplaceUpdated(nextMarketplace);
    }

    function getEntitlement(uint256 tokenId) external view returns (Entitlement memory) {
        if (_ownerOf(tokenId) == address(0)) revert UnknownToken();
        return _entitlements[tokenId];
    }

    function expiresAt(uint256 tokenId) external view returns (uint64) {
        if (_ownerOf(tokenId) == address(0)) revert UnknownToken();
        return _entitlements[tokenId].expiresAt;
    }

    function isTransferable(uint256 tokenId) external view returns (bool) {
        if (_ownerOf(tokenId) == address(0)) return false;
        Entitlement memory entitlement = _entitlements[tokenId];
        return entitlement.transferable && !entitlement.revoked;
    }

    /// @notice True when `account` currently holds a pass that has not expired or been revoked.
    function verifyOwnership(uint256 tokenId, address account) public view returns (bool) {
        if (_ownerOf(tokenId) != account) return false;
        Entitlement memory entitlement = _entitlements[tokenId];
        if (entitlement.revoked) return false;
        if (block.timestamp >= entitlement.expiresAt) return false;
        return true;
    }

    function issueEntitlement(
        address to,
        string calldata productRef,
        uint64 expiry,
        bool transferable,
        string calldata uri
    ) external returns (uint256 tokenId) {
        if (!merchants[msg.sender] && msg.sender != owner()) revert NotMerchant();
        if (to == address(0)) revert ZeroAddress();
        if (expiry <= block.timestamp) revert BadExpiry();

        tokenId = nextId++;
        _safeMint(to, tokenId);
        _entitlements[tokenId] = Entitlement({
            merchant: msg.sender,
            issuedAt: uint64(block.timestamp),
            expiresAt: expiry,
            revoked: false,
            transferable: transferable,
            productRef: productRef
        });
        _uris[tokenId] = uri;
        emit EntitlementIssued(tokenId, to, msg.sender, expiry, transferable, productRef);
    }

    function authorizeTransfer(uint256 tokenId) external {
        if (_ownerOf(tokenId) == address(0)) revert UnknownToken();
        Entitlement storage entitlement = _entitlements[tokenId];
        if (msg.sender != entitlement.merchant) revert NotMerchant();
        entitlement.transferable = true;
        emit TransferAuthorized(tokenId, msg.sender);
    }

    function revokeEntitlement(uint256 tokenId) external {
        if (_ownerOf(tokenId) == address(0)) revert UnknownToken();
        Entitlement storage entitlement = _entitlements[tokenId];
        if (msg.sender != entitlement.merchant && msg.sender != owner()) revert NotMerchant();
        entitlement.revoked = true;
        emit EntitlementRevoked(tokenId, msg.sender);
    }

    /// @notice Used by the marketplace to lock a pass on listing and deliver it on settlement.
    function marketTransfer(address from, address to, uint256 tokenId) external {
        if (msg.sender != marketplace) revert NotMarketplace();
        _update(to, tokenId, from);
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        if (_ownerOf(tokenId) == address(0)) revert UnknownToken();
        return _uris[tokenId];
    }

    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) {
            Entitlement memory entitlement = _entitlements[tokenId];
            if (entitlement.revoked) revert Revoked();
            if (!entitlement.transferable) revert NotTransferable();
            if (msg.sender != marketplace) {
                if (block.timestamp >= entitlement.expiresAt) revert Expired();
                if (msg.sender != from) revert Unauthorized();
            }
        }
        return super._update(to, tokenId, auth);
    }
}
