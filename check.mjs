// Tests for the conversation engine. No test framework needed.
// Run:  node check.mjs
import assert from "node:assert/strict";
import { TRADES } from "./trades.js";
import {
  newConversation,
  nextReply,
  makeSlots,
  pickSlot,
  readAddress,
  readName,
  jobTitle,
} from "./engine.js";

const TODAY = new Date(2026, 11, 22); // a Tuesday, so the dates below never change
let passed = 0;

function test(name, run) {
  try {
    run();
    passed++;
    console.log("ok    " + name);
  } catch (error) {
    console.error("FAIL  " + name + "\n      " + error.message);
    process.exitCode = 1;
  }
}

// Plays a list of customer texts and returns the replies and the finished lead.
function chat(messages, trade = "handyman") {
  const state = newConversation(TODAY);
  const config = { ...TRADES[trade], owner: "Mike", trade };
  const replies = messages.map((m) => nextReply(state, config, typeof m === "string" ? { text: m } : m));
  return { replies, state, lead: state.lead, config };
}

// 1. The scripted demo books a visit for every kind of business.
for (const [trade, data] of Object.entries(TRADES)) {
  test("full demo script books a " + trade + " visit", () => {
    const firstDay = makeSlots(TODAY)[0].day;
    const { lead, replies } = chat(
      data.script.map((l) => (l.photo ? { text: "", photo: data.photo } : l.replace("{DAY}", firstDay))),
      trade,
    );
    assert.equal(lead.status, "booked");
    assert.equal(lead.job, data.job);
    assert.equal(lead.photos.length, 1);
    assert.ok(lead.address && lead.name && lead.slot);
    assert.match(replies.at(-1), /You\u2019re booked for/);
    assert.ok(replies.some((r) => r.includes(data.price)) || trade === "roofing");
  });
}

// 2. People don't answer in order.
test("takes the job and the address from one message", () => {
  const { lead, replies } = chat(["leaky faucet at 44 Oak Lane, how much?"]);
  assert.equal(lead.job, "Leaky faucet");
  assert.equal(lead.address, "44 Oak Lane");
  assert.match(replies[0], /Estimates are free/);
  assert.match(replies[0], /open times/);
});
test("a greeting is not a job", () => {
  const { lead, replies } = chat(["hello there!"]);
  assert.equal(lead.job, null);
  assert.match(replies[0], /What do you need a hand with/);
});
test("answers a price question before asking about the job", () => {
  const { lead, replies } = chat(["how much do you charge?"]);
  assert.equal(lead.job, null);
  assert.match(replies[0], /Estimates are free/);
});
test("lets the customer change the time after booking, without asking their name twice", () => {
  const { lead, replies } = chat(["roof leak", "9 Elm Ct", "1", "Lee", "can we reschedule?", "saturday"]);
  assert.match(replies[4], /off the calendar/);
  assert.equal(lead.status, "booked");
  assert.equal(lead.slot.day, "Saturday");
  assert.equal(lead.name, "Lee");
});

// 3. Rules that matter in real texting.
test("safety comes before booking", () => {
  const { lead, replies } = chat(["I smell gas in the kitchen"]);
  assert.match(replies[0], /call 911 first/);
  assert.equal(lead.urgency, "high");
});
test("a smoke detector install is not an emergency", () => {
  assert.doesNotMatch(chat(["install a smoke detector please"]).replies[0], /911/);
});
test("STOP turns texts off and START turns them back on", () => {
  const { replies, state } = chat(["roof leak", "STOP", "hello?", "START"]);
  assert.match(replies[1], /won\u2019t get any more texts/);
  assert.match(replies[2], /are off/);
  assert.equal(state.stopped, false);
});
test("says it's automated when asked", () => {
  assert.match(chat(["my sink leaks", "are you a real person?"]).replies[1], /automated text assistant/);
});

test("never makes up a job it wasn't told about", () => {
  const { replies, lead } = chat(["How much do you charge?", "1420 Maple Ridge Dr"]);
  assert.equal(lead.job, null);
  assert.equal(lead.address, "1420 Maple Ridge Dr");
  assert.match(replies[1], /What do you need a hand with/);
  assert.equal(chat(["I need a quote for our new office"]).lead.job, "Quote for new office");
});

// 4. The small readers, one at a time.
test("reads times", () => {
  const slots = makeSlots(TODAY); // Wed 23 am, Thu 24 pm, Sat 26 am, Mon 28 pm
  const day = (text) => pickSlot(text, slots)?.day ?? null;
  assert.equal(day("2"), "Thursday");
  assert.equal(day("option 3 please"), "Saturday");
  assert.equal(day("1 pm"), "Thursday"); // a time, not option 1
  assert.equal(day("mon works"), "Monday");
  assert.equal(day("Dec 24"), "Thursday");
  assert.equal(day("the morning one"), "Wednesday");
  assert.equal(day("tuesday"), null); // not open, so don't guess
});
test("never offers Sundays, Christmas or New Year's Day", () => {
  for (let i = 0; i < 366; i++)
    for (const slot of makeSlots(new Date(2026, 0, 1 + i))) {
      assert.notEqual(slot.day, "Sunday");
      assert.ok(!["Dec 25", "Jan 1"].includes(slot.date));
    }
});
test("reads addresses, and isn't fooled by other numbers", () => {
  assert.equal(readAddress("It\u2019s 1420 maple ridge dr"), "1420 Maple Ridge Dr");
  assert.equal(readAddress("22 High Holborn", true), "22 High Holborn");
  assert.equal(readAddress("I have 2 pipes leaking by the way", true), null);
  assert.equal(readAddress("2 weeks ago", true), null);
});
test("reads names", () => {
  assert.equal(readName("it's for ali khan"), "Ali Khan");
  assert.equal(readName("no thanks"), null);
  assert.equal(readName("tuesday afternoon"), null);
});
test("writes short job titles", () => {
  assert.equal(jobTitle("Hi, can you fix my garage door? It's stuck"), "Fix garage door");
  assert.equal(jobTitle("There's water coming from the ceiling!"), "Water coming from the ceiling");
});

console.log("\n" + passed + " checks passed" + (process.exitCode ? ", but some failed" : ""));
