const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

const DAY = 24 * 60 * 60;
const FEE_BPS = 200;

async function deployFixture() {
  const [deployer, alice, bob, merchant, broker, outsider] = await ethers.getSigners();

  const escrow = await (await ethers.getContractFactory("PurchaseEscrow")).deploy();
  const token = await (
    await ethers.getContractFactory("PurchaseToken")
  ).deploy(deployer.address);
  const market = await (
    await ethers.getContractFactory("RecoveryMarketplace")
  ).deploy(await token.getAddress(), broker.address, FEE_BPS);

  await token.setMarketplace(await market.getAddress());
  await token.setMerchant(merchant.address, true);

  return { deployer, alice, bob, merchant, broker, outsider, escrow, token, market };
}

describe("PurchaseEscrow", function () {
  it("pays the merchant only after delivery is confirmed", async function () {
    const { alice, merchant, escrow } = await deployFixture();
    const amount = ethers.parseEther("100");
    const deadline = (await time.latest()) + DAY;

    await escrow.connect(alice).createPurchase(merchant.address, amount, deadline, ethers.id("kit"), "kit");
    await escrow.connect(alice).fundPurchase(1, { value: amount });
    await escrow.connect(merchant).confirmDelivery(1, ethers.id("shipped"));

    await expect(escrow.releasePayment(1)).to.changeEtherBalance(merchant, amount);
    expect((await escrow.getPurchase(1)).status).to.equal(6); // Released
  });

  it("returns the full amount when the deadline passes without delivery", async function () {
    const { alice, merchant, outsider, escrow } = await deployFixture();
    const amount = ethers.parseEther("100");
    const deadline = (await time.latest()) + DAY;

    await escrow.connect(alice).createPurchase(merchant.address, amount, deadline, ethers.id("kit"), "kit");
    await escrow.connect(alice).fundPurchase(1, { value: amount });
    await time.increaseTo(deadline + 1);

    await expect(escrow.connect(outsider).claimTimeoutRefund(1)).to.changeEtherBalances(
      [alice, outsider],
      [amount, 0]
    );
    expect((await escrow.getPurchase(1)).status).to.equal(5); // Refunded
  });

  it("refuses a refund before the deadline and after delivery", async function () {
    const { alice, merchant, escrow } = await deployFixture();
    const amount = ethers.parseEther("40");
    const deadline = (await time.latest()) + DAY;

    await escrow.connect(alice).createPurchase(merchant.address, amount, deadline, ethers.id("kit"), "kit");
    await escrow.connect(alice).fundPurchase(1, { value: amount });

    await expect(escrow.claimTimeoutRefund(1)).to.be.revertedWithCustomError(escrow, "DeadlineNotReached");

    await escrow.connect(merchant).confirmDelivery(1, ethers.id("done"));
    await time.increaseTo(deadline + 1);
    await expect(escrow.claimTimeoutRefund(1)).to.be.revertedWithCustomError(escrow, "InvalidStatus");
  });

  it("lets a dispute delay nothing: delivery still wins if it lands first", async function () {
    const { alice, merchant, escrow } = await deployFixture();
    const amount = ethers.parseEther("10");
    const deadline = (await time.latest()) + DAY;
    await escrow.connect(alice).createPurchase(merchant.address, amount, deadline, ethers.id("kit"), "kit");
    await escrow.connect(alice).fundPurchase(1, { value: amount });
    await escrow.connect(alice).raiseDispute(1);
    await escrow.connect(merchant).confirmDelivery(1, ethers.id("proof"));
    await time.increaseTo(deadline + 1);
    await expect(escrow.claimTimeoutRefund(1)).to.be.revertedWithCustomError(escrow, "InvalidStatus");
    await expect(escrow.releasePayment(1)).to.changeEtherBalance(merchant, amount);
  });

  it("rejects the wrong amount and a second funding", async function () {
    const { alice, merchant, escrow } = await deployFixture();
    const amount = ethers.parseEther("5");
    const deadline = (await time.latest()) + DAY;
    await escrow.connect(alice).createPurchase(merchant.address, amount, deadline, ethers.id("kit"), "kit");
    await expect(escrow.connect(alice).fundPurchase(1, { value: 1 })).to.be.revertedWithCustomError(
      escrow,
      "WrongAmount"
    );
    await escrow.connect(alice).fundPurchase(1, { value: amount });
    await expect(escrow.connect(alice).fundPurchase(1, { value: amount })).to.be.revertedWithCustomError(
      escrow,
      "InvalidStatus"
    );
  });
});

describe("PurchaseToken and RecoveryMarketplace", function () {
  async function issuedPass() {
    const fixture = await deployFixture();
    const { merchant, alice, token } = fixture;
    const expiry = (await time.latest()) + 200 * DAY;
    await token.connect(merchant).issueEntitlement(alice.address, "studio-pro", expiry, true, "ipfs://pro");
    return { ...fixture, expiry, tokenId: 1n };
  }

  it("verifies ownership until expiry or revocation", async function () {
    const { token, alice, merchant, tokenId } = await issuedPass();
    expect(await token.verifyOwnership(tokenId, alice.address)).to.equal(true);
    expect(await token.verifyOwnership(tokenId, merchant.address)).to.equal(false);

    await token.connect(merchant).revokeEntitlement(tokenId);
    expect(await token.verifyOwnership(tokenId, alice.address)).to.equal(false);
  });

  it("blocks transfers until the merchant marks the pass transferable", async function () {
    const { token, merchant, alice, bob } = await deployFixture();
    const expiry = (await time.latest()) + 30 * DAY;
    await token.connect(merchant).issueEntitlement(alice.address, "locked", expiry, false, "");
    await expect(token.connect(alice).transferFrom(alice.address, bob.address, 1)).to.be.revertedWithCustomError(
      token,
      "NotTransferable"
    );
    await token.connect(merchant).authorizeTransfer(1);
    await token.connect(alice).transferFrom(alice.address, bob.address, 1);
    expect(await token.ownerOf(1)).to.equal(bob.address);
  });

  it("settles the resale story: 64 in, 62.72 to the seller, 1.28 to the broker", async function () {
    const { alice, bob, merchant, broker, token, market, tokenId, expiry } = await issuedPass();
    const price = ethers.parseEther("64");
    const minPrice = ethers.parseEther("60");
    const listingExpiry = (await time.latest()) + 10 * DAY;
    expect(listingExpiry).to.be.lt(expiry);

    await market.connect(alice).createListing(tokenId, minPrice, listingExpiry);
    expect(await token.ownerOf(tokenId)).to.equal(await market.getAddress());

    await expect(
      market.connect(bob).createListing(tokenId, minPrice, listingExpiry)
    ).to.be.revertedWithCustomError(market, "NotTransferable");

    const low = ethers.parseEther("50");
    await market.connect(bob).submitOffer(1, low, listingExpiry);
    await expect(market.connect(alice).acceptOffer(1, 1)).to.be.revertedWithCustomError(market, "BelowMinimum");

    await market.connect(bob).submitOffer(1, price, listingExpiry);
    await market.connect(alice).acceptOffer(1, 2);
    await market.connect(bob).fundResale(1, { value: price });
    await expect(market.settleResale(1)).to.be.revertedWithCustomError(market, "TransferUnconfirmed");
    await market.connect(alice).confirmTransfer(1);

    const fee = (price * BigInt(FEE_BPS)) / 10_000n;
    const sellerAmount = price - fee;
    expect(fee).to.equal(ethers.parseEther("1.28"));
    expect(sellerAmount).to.equal(ethers.parseEther("62.72"));

    await expect(market.settleResale(1)).to.changeEtherBalances(
      [alice, broker, market],
      [sellerAmount, fee, -price]
    );
    expect(await token.ownerOf(tokenId)).to.equal(bob.address);
    expect(await token.verifyOwnership(tokenId, alice.address)).to.equal(false);
    expect(await token.verifyOwnership(tokenId, bob.address)).to.equal(true);
    expect((await market.getListing(1)).status).to.equal(4); // Settled
  });

  it("returns the pass when a listing expires unsold", async function () {
    const { alice, token, market, tokenId } = await issuedPass();
    const listingExpiry = (await time.latest()) + DAY;
    await market.connect(alice).createListing(tokenId, ethers.parseEther("60"), listingExpiry);
    await time.increaseTo(listingExpiry + 1);
    await market.cancelExpiredSale(1);
    expect(await token.ownerOf(tokenId)).to.equal(alice.address);
  });

  it("refunds a funded buyer if the listing expires before settlement", async function () {
    const { alice, bob, token, market, tokenId } = await issuedPass();
    const price = ethers.parseEther("64");
    const listingExpiry = (await time.latest()) + DAY;
    await market.connect(alice).createListing(tokenId, ethers.parseEther("60"), listingExpiry);
    await market.connect(bob).submitOffer(1, price, listingExpiry);
    await market.connect(alice).acceptOffer(1, 1);
    await market.connect(bob).fundResale(1, { value: price });
    await market.connect(alice).confirmTransfer(1);
    await time.increaseTo(listingExpiry + 1);

    await expect(market.settleResale(1)).to.be.revertedWithCustomError(market, "BadExpiry");
    await expect(market.cancelExpiredSale(1)).to.changeEtherBalance(bob, price);
    expect(await token.ownerOf(tokenId)).to.equal(alice.address);
  });

  it("refuses settlement of an expired pass", async function () {
    const fixture = await deployFixture();
    const { merchant, alice, bob, token, market } = fixture;
    const expiry = (await time.latest()) + 3 * DAY;
    await token.connect(merchant).issueEntitlement(alice.address, "short", expiry, true, "");
    const listingExpiry = expiry - 10;
    await market.connect(alice).createListing(1, ethers.parseEther("1"), listingExpiry);
    await market.connect(bob).submitOffer(1, ethers.parseEther("1"), listingExpiry);
    await market.connect(alice).acceptOffer(1, 1);
    await market.connect(bob).fundResale(1, { value: ethers.parseEther("1") });
    await time.increaseTo(expiry + 1);
    await expect(market.settleResale(1)).to.be.revertedWithCustomError(market, "AccessExpired");
  });
});
