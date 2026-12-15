// src/lib/cyber-kaiba-dossier.ts — Mark VI Colossal v6.1.2
// Merged Passive Cast-Iron Walls + Active Deception & Yu-Gi-Oh! / Clifford Stoll Dossier

export type DossierTierKey = 'K_5' | 'G6_8' | 'G9_12' | 'UNDERGRAD_TRADE' | 'POST_GRAD';

export interface DossierStagePlate {
  readonly directAnswer: string;
  readonly lewisAnalogy: string;
  readonly depthNoteOrSpec?: string;
  readonly stealthProbeStep: string;
}

export interface CyberDossierEntry {
  readonly id: string;
  readonly title: string;
  readonly principle: string;
  readonly stagePlates: Readonly<Record<DossierTierKey, DossierStagePlate>>;
}

export const CYBER_KAIBA_ACTIVE_DEFENSE_ENTRY: CyberDossierEntry = {
  id: 'CYBER-ACTIVE-DEFENSE-KAIBA-001',
  title: "From Pegasus's 'Hi, Kaiba!' Rabbit to Honeypots, Tarpits & The Attribution Trap",
  principle:
    "Passive defense builds thicker walls, while legal Active Defense uses deception (Honeypots like Clifford Stoll's 1986 Cuckoo's Egg) and exhaustion (Tarpits like LaBrea and Cloudflare Decoy Tarpit Labyrinth) inside your own property—never firing blind counter-strikes that risk hitting innocent hospitals used as human shields.",
  stagePlates: {
    K_5: {
      directAnswer:
        "In Yu-Gi-Oh! Episode 9, when Seto Kaiba tries to sneak into Pegasus's computer using the password Alcatraz, a cartoon rabbit pops up on all three screens yelling 'Hi, Kaiba!' and locks him out.",
      lewisAnalogy:
        'It is like putting a decoy cookie jar filled with noisy bells on the counter so anyone sneaking a cookie rings the alarm while the real cookies stay locked in the pantry.',
      stealthProbeStep:
        'Tap Test Kaiba Trap below to watch W.E.D.N.E.S.D.A.Y. pop up across three monitors and say Hi, Kaiba.',
    },
    G6_8: {
      directAnswer:
        "Pegasus's cartoon rabbit and Dennis Nedry's 'you didn't say the magic word' in Jurassic Park show how defenders use decoy traps called Honeypots and digital quicksand called Tarpits to catch snoops.",
      lewisAnalogy:
        "Just like Batman: Arkham Asylum made pirated capes flop and Serious Sam 3 sent an unkillable pink scorpion after cracked games, smart software turns an intruder's own greed against them.",
      stealthProbeStep:
        'Check how astronomer Clifford Stoll caught a cold-war hacker in 1986 after spotting a tiny 75-cent computer error and setting up a fake folder.',
    },
    G9_12: {
      directAnswer:
        "Active Cyber Defense spans five levels: legal Deception (Honeypots and Canary tokens) and Exhaustion (Tarpits like Tom Liston's LaBrea vs. Code Red or Cloudflare's Decoy Tarpit Labyrinth), gray-area Booby Traps (like the 42.zip bomb), and illegal civilian Hack-Backs.",
      lewisAnalogy:
        "Companies avoid destructive counter-strikes like Neuromancer Black ICE, Code Lyoko's X.A.N.A., or Tron's MCP because real attackers bounce traffic through innocent hospitals as human shields, and as Blue Frog learned in 2006, vigilante counter-strikes trigger massive collateral damage.",
      stealthProbeStep:
        "Compare how law enforcement legally turned LockBit's own ransomware countdown timers against them in Operation Cronos (2024) versus why private defenders report intruders to CISA and the FBI IC3.",
    },
    UNDERGRAD_TRADE: {
      directAnswer:
        "Pegasus executes three distinct defensive maneuvers against Kaiba's satellite intrusion: session lockout, psychological deception, and out-of-band attribution—mirroring modern Canary tokens, LaBrea TCP window tarpits, and law-enforcement operations like Operation Cronos.",
      lewisAnalogy:
        "A classic firewall says 'No' in one millisecond so a scanner checks ten thousand doors a minute; a Tarpit says 'Come right in, one moment' and holds the attacker's thread frozen in digital quicksand while logging their ASN, TLS fingerprint, and IP for the ISP Abuse Desk.",
      depthNoteOrSpec:
        'Legal Boundary: Under 18 U.S.C. § 1030 (CFAA), Levels 1–2 (Honeypots/Tarpits inside your perimeter) are lawful property defense, whereas Levels 4–5 (offensive counter-intrusion outside government warrants like Operation Cronos) risk striking hijacked third-party relays.',
      stealthProbeStep:
        'Inspect the PegasusCyberSentinel forensic receipt to see how tripping /alcatraz generates a pre-formatted CISA, FBI IC3, and ISP Abuse Desk packet.',
    },
    POST_GRAD: {
      directAnswer:
        "The evolution from passive perimeter hardening to active deception—spanning Stoll's 1986 Berkeley honeypot, Liston's 2001 LaBrea zero-window TCP tarpit, Operation Aurora counter-reconnaissance (2010), and 2025–2026 Nepenthes Markov/automated scraper labyrinths—demonstrates how asymmetric time-cost inversion defeats automated exploitation without violating the attribution and escalation constraints of the Computer Fraud and Abuse Act.",
      lewisAnalogy:
        "Across both cybersecurity history (the 2006 Blue Security DDoS collapse) and speculative fiction (Gibson's Black ICE, Ghost in the Shell attack barriers, Cowboy Bebop's MPU, Summer Wars' Love Machine, and 2001's HAL 9000), autonomous retaliation without verified attribution inevitably converts a defensive shield into an indiscriminate kinetic hazard.",
      depthNoteOrSpec:
        'Best-practice Peace Studies & Blue Team synthesis: Combine zero-trust AES-256-GCM storage, local-first air-gap resilience (3-2-1-1-0 Ark), deterministic Canary endpoints (/alcatraz), and automated RDAP/CISA/IC3 forensic dispatch.',
      stealthProbeStep:
        'Review the 5-level Active Defense taxonomy alongside the 7 Cast-Iron Walls in Cyber Judo Shield.',
    },
  },
};
