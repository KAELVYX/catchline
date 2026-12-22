// The conversation engine. No DOM in here, so it runs in the browser and in Node (see check.mjs).
//
// nextReply(state, config, message) reads one customer message, fills in what it learned
// on state.lead, and returns the next text to send. It's a small state machine:
//
//   job -> address -> open times -> pick a time -> name -> booked
//
// Customers don't answer in order, so every message is checked for every detail, and the
// engine only asks for whatever is still missing.

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ---------- state ---------- */

export function newLead() {
  return {
    name: null,
    job: null,
    address: null,
    photos: [],
    urgency: "normal",
    slot: null,
    summary: "",
    status: "idle",
  };
}

export function newConversation(now = new Date()) {
  return { lead: newLead(), slots: makeSlots(now), offered: false, askedAddress: 0, stopped: false };
}

// The next four open visits: one a day, alternating morning and afternoon.
// Skips Sundays, Christmas Day and New Year's Day.
export function makeSlots(now) {
  const slots = [];
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const times = [
    ["9\u201311 AM", "morning"],
    ["1\u20133 PM", "afternoon"],
  ];
  while (slots.length < 4) {
    day.setDate(day.getDate() + 1);
    const holiday =
      (day.getMonth() === 11 && day.getDate() === 25) || (day.getMonth() === 0 && day.getDate() === 1);
    if (day.getDay() === 0 || holiday) continue;
    const [time, part] = times[slots.length % 2];
    const date = MONTHS[day.getMonth()] + " " + day.getDate();
    slots.push({
      id: "s" + (slots.length + 1),
      day: DAYS[day.getDay()],
      date,
      label: DAYS[day.getDay()].slice(0, 3) + ", " + date + ", " + time,
      part,
    });
  }
  return slots;
}

/* ---------- reading a message ---------- */

export const PATTERNS = {
  address:
    /\b\d{1,6}\s+[A-Za-z0-9.'\s]{2,40}?\b(st|street|dr|drive|ave|avenue|rd|road|ln|lane|blvd|ct|court|way|pl|place|cir|circle|pkwy|trl|trail|hwy)\b\.?/i,
  price: /\b(how much|costs?|prices?|pricing|charges?|fees?|expensive|quotes?|estimates?)\b/i,
  quoteFor: /\b(quotes?|estimates?|prices?) (for|on) (?!(this|that|it|you|me|a visit)\b)\w+/i,
  trust: /\b(insur\w*|claims?|licen[sc]\w*|bonded|warrant\w*|guarantee\w*)\b/i,
  urgent:
    /\b(asap|emergency|urgent\w*|right now|right away|today|flood\w*|freezing|really cold|no heat|as early)\b/i,
  danger:
    /(\b(smell\w*|see|seeing|lots of)\s+(of\s+)?(gas|smoke|sparks)\b|\bgas (smell|leak)|\bspark(s|ing)\b|\bon fire\b|\belectrical fire\b|\bcarbon monoxide\b)/i,
  detector: /\b(detector|alarm)s?\b/i,
  greeting: /^(hi|hiya|hello|hey|yo|salam|good (morning|afternoon|evening))( there)?[\s!.,]*$/i,
  bot: /(\b(are you|r u|is this|am i)\b.{0,30}\b(bot|robot|ai|automated|human|person|real|machine|computer|chatgpt)\b|^(bot|robot|ai)\?)/i,
  human: /\b(speak|talk|call|chat)\b.{0,20}\b(human|person|someone|somebody|owner|manager|back)\b/i,
  stop: /^(stop|stopall|unsubscribe|end|quit)[\s.!]*$/i,
  start: /^(start|unstop)[\s.!]*$/i,
  thanks: /^(ok|okay|great|perfect|cool)?[\s,]*(thanks|thank you|thx|ty|cheers)\b/i,
  change: /\b(cancel|reschedul\w*|different (time|day)|another (time|day)|change (it|the|my))\b/i,
  broken:
    /(leak|broke|stopp|not working|won.?t|doesn.?t|damage|crack|clog|hail|drip|flood|cold|nois|loose|stuck|missing)/i,
  task: /\b(replac\w*|repair\w*|install\w*|fix\w*|mount\w*|build\w*|paint\w*|clean\w*)\b/i,
  weekday: /\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(day|sday|nesday|rsday|urday)?\b/i,
};

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const titleCase = (s) => s.replace(/(^|[\s-])[a-z]/g, (c) => c.toUpperCase());

// Turn "Hi, can you fix my garage door? It's stuck" into "Fix garage door".
export function jobTitle(text) {
  let s = text
    .replace(/^(hi|hello|hey|good (morning|afternoon|evening))( there)?[,!. ]+/i, "")
    .replace(/^(yes|yeah|yep|so|well|ok|okay)[,!. ]+/i, "")
    .replace(/^how much (would|does|do|will|is) (it|you) (cost|charge|be)?\s*(to|for)?\s*/i, "")
    .replace(/^how much (to|for|is)\s+/i, "")
    .replace(
      /^(can|could|would|do) (you|someone|somebody)( guys)?( please)?( come)?( and)?( help( me)?( with)?)?\s+/i,
      "",
    )
    .replace(/^(i|we)( would|.d)? ?(need|want|have|.ve got|got|like)( someone to| somebody to| to)?\s+/i, "")
    .replace(/^(can|could|may) (i|we) (please )?(get|have)\s+/i, "")
    .replace(/^(there.s|there is|there are|it.s)\s+/i, "")
    .replace(/^(i|we) (can )?smell\s+/i, "smell of ")
    .replace(PATTERNS.address, "")
    .trim();
  s = s.split(/[.!?,\n]/)[0].split(/\s+and\s+/i)[0];
  s = s
    .replace(/^(a|an|the|my|our|some)\s+/i, "")
    .replace(/\b(my|our)\s+/gi, "")
    .replace(/\s+(please|at|on)?\s*$/i, "");
  if (s.length > 60) s = s.slice(0, 57).replace(/\s\S*$/, "") + "\u2026";
  return capitalise(s);
}

export function readAddress(text, wasAsked) {
  const match = text.match(PATTERNS.address);
  // "2 pipes leaking by the way" has a number and ends in "way", but it isn't an address.
  if (match && !/\b(in|by|is|are|and|leak\w*|the way)\b/i.test(match[0])) return titleCase(match[0].trim());

  // Not every address ends in "Street". Once we've asked for one, accept a reply that
  // starts like an address, such as "22 High Holborn" or "House 12, Block C".
  const rest = text
    .replace(/^(it.?s|it is|we.?re at|i.?m at|i live at|at|(my |the )?address is)\s+/i, "")
    .replace(/[.!]+$/, "")
    .trim();
  const startsLikeAddress =
    /^(\d|house|flat|apt|apartment|unit|plot|block|street|suite|building|no\.?\s?\d)/i.test(rest);
  if (
    wasAsked &&
    startsLikeAddress &&
    /\d/.test(rest) &&
    /[a-z]{3}/i.test(rest) &&
    rest.length <= 80 &&
    !rest.includes("?") &&
    !PATTERNS.broken.test(rest) &&
    !/\b(ago|(hour|day|week|month|year|photo|picture|pic)s?)\b/i.test(rest)
  )
    return titleCase(rest);
  return null;
}

export function pickSlot(text, slots) {
  const low = text.toLowerCase();
  const byDate = slots.find((s) => new RegExp("\\b" + s.date.toLowerCase() + "\\b").test(low));
  if (byDate) return byDate;

  const part = /\b(morning|early|am)\b|\d\s*am\b/.test(low)
    ? "morning"
    : /\b(afternoon|pm|after lunch)\b|\d\s*pm\b/.test(low)
      ? "afternoon"
      : null;
  const byDay = slots.filter((s) => {
    const name = s.day.toLowerCase();
    return new RegExp("\\b(" + name + "|" + name.slice(0, 3) + ")\\b").test(low);
  });
  if (byDay.length) return byDay.find((s) => !part || s.part === part) || byDay[0];
  if (PATTERNS.weekday.test(low)) return null; // they named a day we don't have open

  // "2" or "option 2", but not "2 pm" or "2:30".
  const number = low.match(/(?:^|\s|#)([1-4])(?!\s*(?:am|pm|:|\d|o.?clock))(?=[\s.,!)]|$)/);
  if (number) return slots[number[1] - 1];
  if (/\b(first|earliest|soonest)\b/.test(low)) return slots[0];
  if (/\bsecond\b/.test(low)) return slots[1];
  if (/\b(third|last)\b/.test(low)) return slots[2];
  if (part) return slots.find((s) => s.part === part);
  if (/\b(that works|sounds good|works for me|any ?time|any of (them|those)|whenever)\b/.test(low))
    return slots[0];
  return null;
}

export function readName(text) {
  const name = text
    .replace(/^(it.?s for|it.?s|my name is|my name.?s|name is|this is|i.?m|put it under|under|for)\s+/i, "")
    .replace(/\s+(here|please|thanks|thank you)$/i, "")
    .replace(/[.!,]+$/, "")
    .trim();
  if (!name || /[\d?]/.test(name) || name.split(/\s+/).length > 4) return null;
  if (PATTERNS.weekday.test(name) || /\b(morning|afternoon|evening|tomorrow|time)\b/i.test(name)) return null;
  if (/^(yes|yeah|yep|no|nope|ok|okay|sure|thanks|thank you|hi|hello|what|why|great|perfect)\b/i.test(name))
    return null;
  return titleCase(name);
}

/* ---------- writing the reply ---------- */

const listSlots = (slots) =>
  slots
    .slice(0, 3)
    .map((s, i) => i + 1 + ") " + s.label)
    .join("\n");

function confirmBooking(state, config) {
  const { lead } = state;
  lead.status = "booked";
  return (
    "Thanks, " +
    lead.name.split(" ")[0] +
    "! You\u2019re booked for " +
    lead.slot.label +
    " at " +
    lead.address +
    ". " +
    config.owner +
    " will text you before heading over, and you\u2019ll get a reminder the evening before."
  );
}

// Answers to side questions. They go in front of whatever the engine asks next.
function answerQuestion(text, config) {
  if (PATTERNS.human.test(text))
    return "Sure, I\u2019ll ask " + config.owner + " to call you back at this number. ";
  if (PATTERNS.bot.test(text))
    return (
      "I\u2019m " +
      config.biz +
      "\u2019s automated text assistant. " +
      config.owner +
      " sees everything you send here. "
    );
  if (PATTERNS.price.test(text)) return config.price + " ";
  if (PATTERNS.trust.test(text))
    return config.trade === "roofing"
      ? "Yes, we help with insurance claims. We photograph the damage and give you a report for your adjuster. "
      : "Yes, " + config.biz + " is licensed and insured. ";
  return "";
}

function writeReply(state, config, message) {
  const { lead, slots } = state;
  const text = (message.text || "").trim();
  if (message.photo) lead.photos.push(message.photo);

  // Texting rules come before everything else: STOP always works.
  if (PATTERNS.stop.test(text)) {
    state.stopped = true;
    return "You won\u2019t get any more texts from " + config.biz + ". Reply START to turn them back on.";
  }
  if (state.stopped) {
    if (!PATTERNS.start.test(text))
      return "Texts from " + config.biz + " are off. Reply START to turn them back on.";
    state.stopped = false;
    return "You\u2019re back on. What can we help you with?";
  }

  // Then safety, before any talk of booking.
  if (PATTERNS.danger.test(text) && !PATTERNS.detector.test(text)) {
    lead.urgency = "high";
    if (!lead.job) lead.job = jobTitle(text);
    return (
      "If you smell gas or see sparks or smoke, please leave the house and call 911 first. Once you\u2019re safe, text me back and I\u2019ll get " +
      config.owner +
      " out to you as soon as possible."
    );
  }

  if (PATTERNS.urgent.test(text)) lead.urgency = "high";
  const address = !lead.address && readAddress(text, state.askedAddress > 0);
  if (address) lead.address = address;
  let answer = answerQuestion(text, config);

  // 1. What's the job?
  if (!lead.job) {
    if (message.photo && !text)
      return "Thanks for the photo! What\u2019s going on, so I can get the right person out to you?";
    if (PATTERNS.greeting.test(text)) return "Hi! What do you need a hand with?";
    const saysWhat = PATTERNS.broken.test(text) || PATTERNS.task.test(text) || PATTERNS.quoteFor.test(text);
    if (answer && !saysWhat) return answer + "What do you need a hand with?";
    lead.job = config.script && text === config.script[0] ? config.job : jobTitle(text) || null;
    // An address on its own is useful, but it doesn't say what the visit is for.
    if (!lead.job) return (address ? "Thanks, got the address. " : "") + "What do you need a hand with?";
    if (!answer)
      answer =
        lead.urgency === "high"
          ? "Sorry about that, we\u2019ll try to get someone out quickly. "
          : PATTERNS.broken.test(text)
            ? "Sorry to hear that, we can help. "
            : "Happy to help with that. ";
    if (!lead.address) {
      state.askedAddress++;
      return (
        answer +
        "Could you send a photo or two of it and the address? That way " +
        config.owner +
        " knows what to expect before the visit."
      );
    }
  }

  // 2. Where is it?
  if (!lead.address) {
    state.askedAddress++;
    if (message.photo) return "Thanks, that helps a lot. What\u2019s the address for the visit?";
    if (state.askedAddress > 2)
      return (
        answer + "Could you send the street address with the number, so " + config.owner + " can find you?"
      );
    return (answer || "Got it. ") + "What\u2019s the address for the visit?";
  }

  // 3. Offer the open times once.
  if (!state.offered) {
    state.offered = true;
    return (
      (answer || (address ? "Thanks! " : "")) +
      "Here are the next open times for a visit:\n" +
      listSlots(slots) +
      "\nWhich works best? You can reply with the number."
    );
  }

  // 4. Which time?
  if (!lead.slot) {
    const slot = pickSlot(text, slots);
    if (slot) {
      lead.slot = slot;
      if (lead.name) return confirmBooking(state, config);
      return (
        answer +
        "Great, I\u2019ve got you down for " +
        slot.label +
        ". What name should I put the booking under?"
      );
    }
    if (answer) return answer + "Which time works for you?\n" + listSlots(slots);
    if (message.photo) return "Got the photo, thanks. Which of those times works for you?";
    const start = PATTERNS.weekday.test(text) ? "That day isn\u2019t open right now." : "No problem.";
    return (
      start +
      " Which of these works best?\n" +
      listSlots(slots) +
      "\nOr tell me a day that suits you and I\u2019ll check with " +
      config.owner +
      "."
    );
  }

  // Changing or cancelling a time puts it back on the list, whether or not we have a name yet.
  if (PATTERNS.change.test(text)) {
    lead.slot = null;
    lead.status = "qualified";
    return (
      "No problem, I\u2019ve taken that time off the calendar. Which of these works better?\n" +
      listSlots(slots)
    );
  }

  // 5. Who is it for?
  if (!lead.name) {
    // They may change their mind about the time before giving a name.
    const other = PATTERNS.weekday.test(text) ? pickSlot(text, slots) : null;
    if (other && other !== lead.slot) {
      lead.slot = other;
      return "Sure, I\u2019ve moved it to " + other.label + ". What name should I put the booking under?";
    }
    const name = answer ? null : readName(text);
    if (!name) return answer + "What name should I put the booking under?";
    lead.name = name;
    return confirmBooking(state, config);
  }

  // 6. Booked. Photos, questions and thanks still get a sensible answer.
  if (answer) return answer.trim();
  if (message.photo)
    return (
      "Got it, I\u2019ve added the photo to your booking so " + config.owner + " sees it before the visit."
    );
  if (PATTERNS.thanks.test(text)) return "You\u2019re welcome! See you " + lead.slot.label + ".";
  if (text.includes("?"))
    return "Good question. I\u2019ll have " + config.owner + " text you about that before the visit.";
  return "You\u2019re all set for " + lead.slot.label + ". If anything changes, just text this number.";
}

// The two or three lines the owner reads instead of the whole chat.
export function summarise(lead) {
  const parts = [(lead.job || "New lead") + "."];
  if (lead.address) parts.push("At " + lead.address + ".");
  if (lead.photos.length)
    parts.push(lead.photos.length + (lead.photos.length > 1 ? " photos" : " photo") + " sent.");
  if (lead.urgency === "high") parts.push("Wants it fast.");
  parts.push(
    lead.slot
      ? "Booked " + lead.slot.label + (lead.name ? " for " + lead.name : "") + "."
      : "Not booked yet.",
  );
  return parts.join(" ");
}

// One turn of the conversation: read the message, update the lead, return the reply.
export function nextReply(state, config, message) {
  const reply = writeReply(state, config, message);
  const { lead } = state;
  if (lead.job && lead.status !== "booked")
    lead.status = state.offered || lead.address ? "qualified" : "texting";
  lead.summary = summarise(lead);
  return reply;
}
