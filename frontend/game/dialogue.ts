import type { Dialogue } from "./store";
import type { Save } from "./types";

export function scriptFor(npc: string, name: string, save: Save): Dialogue {
  if (npc === "guardian") return guardian(name, save);
  if (npc === "broker") return broker(name, save);
  if (npc === "scout") return scout(name, save);
  if (npc === "auditor") return auditor(name, save);
  if (npc === "teller") return teller(name, save);
  if (npc === "studio") return studio(name, save);
  if (npc === "tailor") return tailor(name);
  if (npc === "barber") return barber(name);
  return home(name, save);
}

function home(name: string, save: Save): Dialogue {
  return {
    speaker: "House terminal",
    text: save.dawn
      ? `The city is lit, ${name}. The desk still keeps the ledger, separate from your clothes and your rank.`
      : `Welcome home, ${name}. The bed saves nothing the ledger does not already know. Your progress is kept on this device.`,
    choices: [
      { label: "Open the mission board", action: "phone" },
      { label: "Check the wardrobe", action: "equip" },
      { label: "Leave it", action: "close" },
    ],
  };
}

function guardian(name: string, save: Save): Dialogue {
  if (save.missions.guardian) {
    return {
      speaker: "Guardian",
      text: `The Vault holds, ${name}. That refund is on the record. I will not run it twice.`,
      choices: [{ label: "Show me the record", action: "history" }, { label: "Good", action: "close" }],
    };
  }
  return {
    speaker: "Guardian",
    text: `Recovery protocol online. ${name}, a protected payment of 100 HBAR sits past its deadline. Priority onboarding was never delivered. I can return the money only because the rules already allow it.`,
    choices: [
      { label: "Inspect the contract", action: "inspect-refund" },
      { label: "Authorize the refund", action: "confirm-refund" },
      { label: "Not yet", action: "close" },
    ],
  };
}

function broker(name: string, save: Save): Dialogue {
  if (!save.missions.guardian) {
    return {
      speaker: "Broker",
      text: `The Vault is still dark, ${name}. I don't move a pass for a city that cannot get its own money back.`,
      choices: [{ label: "I'll wake the Vault", action: "close" }],
    };
  }
  if (save.missions.broker) {
    return {
      speaker: "Broker",
      text: `The pass changed hands, ${name}. Alice no longer opens Studio. Bob does. Lane, Moss, and Bob were simulated buyers in the prepared ledger, not outside customers.`,
      choices: [
        { label: "Check Studio", action: "studio" },
        { label: "Leave", action: "close" },
      ],
    };
  }
  return {
    speaker: "Broker",
    text: `${name}, Alice holds Annual Pro. Price 120 HBAR, term 12 months, about 4 months used, the rest still live. The listing minimum is 60 HBAR. I will refuse anything under it. Three simulated buyers are already bidding: 50, 58, and 64.`,
    choices: [
      { label: "Negotiate", action: "run-broker" },
      { label: "Approve the settlement", action: "confirm-settle" },
      { label: "Hold", action: "close" },
    ],
  };
}

function scout(name: string, save: Save): Dialogue {
  if (!save.missions.broker) {
    return {
      speaker: "Scout",
      text: `The market is still shut, ${name}. A name is useless until someone is willing to be paid.`,
      choices: [{ label: "I'll find Broker", action: "close" }],
    };
  }
  return {
    speaker: "Scout",
    text: save.missions.ens
      ? `The names answer, ${name}. If the chain has the record, I say so. If it doesn't, I say the catalog served it.`
      : `${name}, give me a name. I will read it, call its endpoint, and show you the payment address. I will not pretend a catalog entry is a chain record.`,
    choices: [
      { label: "Resolve broker.reclaim.eth", action: "resolve", name: "broker.reclaim.eth" },
      { label: "Resolve guardian.reclaim.eth", action: "resolve", name: "guardian.reclaim.eth" },
      { label: "Resolve scout.reclaim.eth", action: "resolve", name: "scout.reclaim.eth" },
      { label: "Resolve auditor.reclaim.eth", action: "resolve", name: "auditor.reclaim.eth" },
      { label: "Later", action: "close" },
    ],
  };
}

function teller(name: string, save: Save): Dialogue {
  return {
    speaker: "Teller",
    text: save.missions.swap
      ? `That quote came from Uniswap, ${name}. It was Sepolia ETH to USDC. It did not touch the Hedera balance.`
      : `${name}, this desk quotes ETH to USDC on Sepolia. Hedera is a different set of books. If I only have a local estimate, the bank stays marked experimental.`,
    choices: [
      { label: "Quote 0.05 ETH", action: "quote" },
      { label: "Not now", action: "close" },
    ],
  };
}

function studio(name: string, save: Save): Dialogue {
  return {
    speaker: "Studio clerk",
    text: save.missions.broker
      ? `The desk checks the pass on the server, ${name}. Ask it to write for Alice, then for Bob.`
      : `${name}, Studio Pro is listed, so the holder cannot use it and sell it at once. After a real transfer, the old holder loses the desk and the buyer gains it.`,
    choices: [
      { label: "Who can write?", action: "studio" },
      { label: "Leave", action: "close" },
    ],
  };
}

function tailor(name: string): Dialogue {
  return {
    speaker: "Tailor",
    text: `Clothes are not money, ${name}. Rank and jackets stay out of the ledger. I can put on anything you have earned.`,
    choices: [
      { label: "Open the rack", action: "equip" },
      { label: "Just looking", action: "close" },
    ],
  };
}

function barber(name: string): Dialogue {
  return {
    speaker: "Barber",
    text: `Sit down, ${name}. Hair, a hat, a beard. None of it spends.`,
    choices: [
      { label: "Change my look", action: "equip" },
      { label: "Keep it", action: "close" },
    ],
  };
}

function auditor(name: string, save: Save): Dialogue {
  if (save.missions.monolith) {
    return {
      speaker: "Auditor",
      text: `Aurelia is awake, ${name}. Roam it. The ledger is still the ledger.`,
      choices: [{ label: "Walk", action: "close" }],
    };
  }
  return {
    speaker: "Auditor",
    text: `${name}, the Monolith kept the contracts closed and the passes unnamed. Show me a settlement that moved real access. I will read the server, not the story.`,
    choices: [
      { label: "Verify the transfer", action: "verify-monolith" },
      { label: "Not yet", action: "close" },
    ],
  };
}
