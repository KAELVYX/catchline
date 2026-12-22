// Demo data for the four kinds of business. All names, prices and addresses are made up.
// Sample photos are drawn as small SVGs, so the demo needs no image files.
const svgPhoto = (b) =>
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150" viewBox="0 0 200 150">' + b + "</svg>",
  );
// Everything that changes with the kind of business: name, prices, sample chat and photo.
export const TRADES = {
  handyman: {
    label: "Handyman",
    biz: "Ridgeline Home Repair",
    services:
      "general home repairs: plumbing fixes, drywall, doors, fixtures, TV mounting, decks and fences, small carpentry",
    price:
      "Estimates are free. Most small repairs land between $150 and $450, and the tech confirms the price on site before any work starts.",
    job: "Leak under the kitchen sink",
    script: [
      "Hi, I have a leak under my kitchen sink and the cabinet floor is getting soft",
      { photo: true },
      "It\u2019s 1420 Maple Ridge Dr",
      "How much does something like that usually cost?",
      "{DAY} morning works for me",
      "Dana Lopez",
    ],
    photo: {
      desc: "a dripping pipe joint under a kitchen sink, with a dark water stain on the cabinet floor",
      src: svgPhoto(
        '<rect width="200" height="150" fill="#3a2c22"/><rect x="10" y="10" width="180" height="130" fill="#6d5541"/><rect x="10" y="108" width="180" height="32" fill="#4a382a"/><ellipse cx="104" cy="122" rx="52" ry="11" fill="#2a1f17"/><path d="M80 10v52a14 14 0 0 0 14 14h12a14 14 0 0 0 14-14V10" fill="none" stroke="#c9ccd1" stroke-width="12"/><rect x="74" y="34" width="24" height="10" rx="3" fill="#e2e4e8"/><circle cx="86" cy="58" r="4" fill="#8fd3ff"/><circle cx="88" cy="84" r="3" fill="#8fd3ff"/><circle cx="90" cy="104" r="3.5" fill="#8fd3ff"/>',
      ),
    },
    earlier: [
      ["Ceiling fan install, 2 rooms", "Booked tomorrow 1\u20133 PM"],
      ["Fence gate won\u2019t latch", "Waiting on photos"],
    ],
  },
  hvac: {
    label: "HVAC",
    biz: "Northwind Heating & Air",
    services: "furnace and heat pump repair, AC repair, tune-ups, thermostat installs, new system quotes",
    price:
      "A diagnostic visit is $89, and it\u2019s waived if you go ahead with the repair. The tech gives you the exact repair price before starting.",
    job: "Furnace not heating",
    script: [
      "Our furnace stopped blowing warm air and the house is getting really cold",
      { photo: true },
      "We\u2019re at 88 Cedar Hollow Ln",
      "Is there a charge for the visit?",
      "{DAY} morning please, as early as possible",
      "Chris Patel",
    ],
    photo: {
      desc: "a furnace with its front panel open and a thermostat reading 61 degrees",
      src: svgPhoto(
        '<rect width="200" height="150" fill="#cfd6db"/><rect x="40" y="14" width="78" height="130" rx="4" fill="#eef1f3" stroke="#9aa5ad" stroke-width="3"/><rect x="50" y="26" width="58" height="40" fill="#2f363b"/><rect x="56" y="76" width="46" height="8" fill="#9aa5ad"/><rect x="56" y="90" width="46" height="8" fill="#9aa5ad"/><rect x="136" y="40" width="44" height="54" rx="8" fill="#fbfbfb" stroke="#9aa5ad" stroke-width="2"/><text x="158" y="74" font-family="Arial" font-size="20" font-weight="700" text-anchor="middle" fill="#e8452c">61\u00b0</text>',
      ),
    },
    earlier: [
      ["AC tune-up before summer", "Booked Friday 9\u201311 AM"],
      ["Thermostat keeps resetting", "Answered, no visit needed"],
    ],
  },
  roofing: {
    label: "Roofing",
    biz: "Summit Peak Roofing",
    services:
      "roof inspections, storm and hail damage, leak repair, full replacements, help with insurance claims",
    price:
      "Roof inspections are free. If there\u2019s storm damage, we document it with photos so you can use it for an insurance claim.",
    job: "Possible hail damage, missing shingles",
    script: [
      "We had a hail storm last week and I can see shingles in the yard",
      { photo: true },
      "3307 Willow Bend Ct",
      "Do you help with insurance claims?",
      "{DAY} morning is good",
      "Morgan Reyes",
    ],
    photo: {
      desc: "a section of roof with several missing shingles and loose shingles on the grass below",
      src: svgPhoto(
        '<rect width="200" height="150" fill="#9fd2f0"/><path d="M0 90L100 30l100 60v60H0z" fill="#5b5f66"/><path d="M0 90L100 30l100 60" fill="none" stroke="#3b3e43" stroke-width="5"/><rect x="88" y="62" width="22" height="12" fill="#c9a77a"/><rect x="122" y="80" width="18" height="10" fill="#c9a77a"/><rect x="0" y="128" width="200" height="22" fill="#5c9b4a"/><rect x="40" y="132" width="16" height="7" fill="#3b3e43" transform="rotate(-12 48 135)"/><rect x="140" y="136" width="16" height="7" fill="#3b3e43" transform="rotate(9 148 139)"/>',
      ),
    },
    earlier: [
      ["Leak over the garage after rain", "Booked Thursday 2\u20134 PM"],
      ["Gutter guard quote", "Sent to owner for pricing"],
    ],
  },
  plumbing: {
    label: "Plumbing",
    biz: "Clearwater Plumbing Co.",
    services: "leaks, water heaters, drains and clogs, toilets, faucets, sewer line checks",
    price:
      "The service call is $79, and it\u2019s waived if we do the repair. You get the full price before any work starts.",
    job: "Water heater leaking",
    script: [
      "My water heater is leaking from the bottom and there\u2019s water on the garage floor",
      { photo: true },
      "It\u2019s 510 Brookstone Ave",
      "What does a service call cost?",
      "{DAY} morning works",
      "Sam Okafor",
    ],
    photo: {
      desc: "a tank water heater in a garage with a puddle spreading from its base",
      src: svgPhoto(
        '<rect width="200" height="150" fill="#b9b2a7"/><rect y="118" width="200" height="32" fill="#8d877d"/><ellipse cx="100" cy="128" rx="70" ry="12" fill="#6f8fa6" opacity=".8"/><rect x="66" y="14" width="68" height="112" rx="12" fill="#eceae6" stroke="#9a948b" stroke-width="3"/><rect x="82" y="92" width="36" height="16" rx="3" fill="#d14b3a"/><path d="M90 14V4M110 14V4" stroke="#b57a3a" stroke-width="5"/>',
      ),
    },
    earlier: [
      ["Kitchen drain clogged", "Booked tomorrow 8\u201310 AM"],
      ["Toilet runs all night", "Waiting on reply"],
    ],
  },
};
