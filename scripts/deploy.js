const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const broker = process.env.BROKER_ADDRESS || deployer.address;
  const feeBps = Number(process.env.BROKER_FEE_BPS || 200);
  const merchant = process.env.MERCHANT_ADDRESS || deployer.address;

  console.log(`Network: ${hre.network.name}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Broker fee recipient: ${broker}`);

  const escrow = await (await hre.ethers.getContractFactory("PurchaseEscrow")).deploy();
  await escrow.waitForDeployment();

  const token = await (await hre.ethers.getContractFactory("PurchaseToken")).deploy(deployer.address);
  await token.waitForDeployment();

  const market = await (
    await hre.ethers.getContractFactory("RecoveryMarketplace")
  ).deploy(await token.getAddress(), broker, feeBps);
  await market.waitForDeployment();

  const wire = await token.setMarketplace(await market.getAddress());
  await wire.wait();
  const allow = await token.setMerchant(merchant, true);
  await allow.wait();

  const addresses = {
    network: hre.network.name,
    chainId: Number((await hre.ethers.provider.getNetwork()).chainId),
    deployer: deployer.address,
    broker,
    merchant,
    feeBps,
    PurchaseEscrow: await escrow.getAddress(),
    PurchaseToken: await token.getAddress(),
    RecoveryMarketplace: await market.getAddress(),
  };

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${hre.network.name}.json`);
  fs.writeFileSync(outFile, JSON.stringify(addresses, null, 2));
  console.log(JSON.stringify(addresses, null, 2));
  console.log(`Wrote ${outFile}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
