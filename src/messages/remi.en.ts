/**
 * Copy: Remi, the conversational payments agent: chat home, cards, composer (src/app/(app)/remi, src/components/remi).
 * Merged into `en` (src/messages/en.ts) and read through `t()`. Keys are namespaced
 * "remi." so feature files never collide.
 */
export const remiEn = {
  /* the screen */
  "remi.title": "Remi",
  "remi.aiLabel": "AI assistant",
  "remi.aiLabelLong": "Remi is an AI assistant",
  "remi.speakerRemi": "Remi, AI assistant:",
  "remi.speakerYou": "You:",
  "remi.conversation": "Conversation with Remi",
  "remi.loading": "Loading the conversation",
  "remi.loadFailed": "This conversation did not load",

  /* rates */
  "remi.rates.label": "Today's rates",
  "remi.rates.pair": "1 {source} = {rate} {target}",
  "remi.rates.asOf": "at {time}",
  "remi.rates.loading": "Loading today's rates",
  "remi.rates.failed": "Rates did not load.",
  "remi.rates.retry": "Load rates again",
  "remi.rates.none": "No rates to show right now.",

  /* conversations */
  "remi.threads.title": "Conversations",
  "remi.threads.open": "Conversations",
  "remi.threads.new": "New conversation",
  "remi.threads.search": "Search conversations",
  "remi.threads.loading": "Loading conversations",
  "remi.threads.none": "No conversations yet",
  "remi.threads.noneBody": "Your conversations with Remi will show here.",
  "remi.threads.empty": "No conversations match that search.",
  "remi.threads.emptyBody": "Try a name, an amount or a word from the conversation.",
  "remi.threads.current": "Current conversation",
  "remi.threads.untitled": "New conversation",

  /* the empty thread */
  "remi.meet.title": "Meet Remi",
  "remi.meet.lead": "Remi is an AI assistant that prepares payments for you. Tell it who to pay and how much, in your own words.",
  "remi.meet.can1": "Send money to people you've saved",
  "remi.meet.can2": "Check a rate and the fee before you send",
  "remi.meet.can3": "Track a transfer and find a receipt",
  "remi.meet.confirm": "Nothing is paid until you check the slip and confirm with your PIN.",
  "remi.meet.try": "Try one of these",

  /* the composer */
  "remi.composer.label": "Message Remi",
  "remi.composer.placeholder": "Ask Remi to send money",
  "remi.composer.send": "Send message",
  "remi.composer.mic": "Speak instead of typing",
  "remi.composer.micHint": "To speak instead of typing, use the microphone on your keyboard. Remi turns what you say into text in the field.",
  "remi.composer.busy": "Remi is replying",
  "remi.composer.note": "Remi can make mistakes. Check every slip before you confirm.",
  "remi.suggestions": "Suggestions",

  /* streaming and errors */
  "remi.typing": "Remi is typing",
  "remi.stream.failed": "Remi could not reply",
  "remi.stream.retry": "Send again",
  "remi.unavailable.title": "Remi is not available right now",
  "remi.unavailable.body": "You can still send money with the classic screens.",
  "remi.unavailable.action": "Send money",
  "remi.statusFailed": "Remi's status did not load. You can still send money with the classic screens.",

  /* cards: shared */
  "remi.card.loading": "Loading",
  "remi.card.failed": "This card did not load",
  "remi.card.answer": "Your answer",

  /* payment slip */
  "remi.slip.loading": "Loading the payment slip",
  "remi.slip.replaced": "This slip was updated. The latest version is further down.",
  "remi.slip.confirmed": "Confirmed. The status is below.",
  "remi.edit.title": "Change this payment",
  "remi.edit.lead": "Change the amount or how you pay. The rate and fee are worked out again.",
  "remi.edit.amountSend": "You send",
  "remi.edit.amountGet": "{name} gets",
  "remi.edit.side": "Amount to set",
  "remi.edit.sideSend": "What you send",
  "remi.edit.sideGet": "What they get",
  "remi.edit.method": "Pay with",
  "remi.edit.save": "Update slip",
  "remi.edit.cancel": "Keep as it is",
  "remi.edit.amountRequired": "Enter an amount.",
  "remi.edit.failed": "The slip was not updated",
  "remi.edit.saved": "Slip updated",

  /* clarify */
  "remi.clarify.chosen": "chosen",

  /* recipient picker */
  "remi.picker.label": "Choose who to pay",
  "remi.picker.loading": "Loading recipients",
  "remi.picker.verified": "Name verified",
  "remi.picker.meta": "{bank} ending {ending} · {currency}",
  "remi.picker.add": "Add someone new",
  "remi.picker.none": "These recipients are no longer saved.",
  "remi.picker.chosen": "Chosen",

  /* rate quote */
  "remi.quote.title": "{source} to {target}",
  "remi.quote.loading": "Loading the quote",
  "remi.quote.rate": "Rate",
  "remi.quote.fee": "Fee",
  "remi.quote.youSend": "You send",
  "remi.quote.theyGet": "They get",
  "remi.quote.arrival": "Estimated arrival",
  "remi.quote.held": "Rate held for {time}",
  "remi.quote.expired": "Rate lock ended. Sending this gets a new rate.",
  "remi.quote.send": "Send this",

  /* status timeline */
  "remi.timeline.title": "Transfer to {name}",
  "remi.timeline.loading": "Loading the transfer status",

  /* receipt */
  "remi.receipt.title": "Receipt",
  "remi.receipt.loading": "Loading the receipt",
  "remi.receipt.number": "Receipt number",
  "remi.receipt.to": "To",
  "remi.receipt.youSent": "You sent",
  "remi.receipt.fee": "Fee",
  "remi.receipt.charged": "Charged",
  "remi.receipt.rate": "Rate",
  "remi.receipt.theyGot": "They get",
  "remi.receipt.method": "Paid with",
  "remi.receipt.status": "Status",
  "remi.receipt.view": "View receipt",
  "remi.receipt.share": "Share",
  "remi.receipt.shareTitle": "Remi receipt {number}",
  "remi.receipt.shareText": "Receipt {number} for a transfer to {name}.",
  "remi.receipt.copied": "Receipt link copied",
  "remi.receipt.copyFailed": "That did not copy. Open the receipt and copy its address instead.",

  /* activity */
  "remi.activity.label": "Recent transfers",
  "remi.activity.loading": "Loading recent transfers",
  "remi.activity.none": "No transfers to show.",

  /* handoff */
  "remi.handoff.ADD_RECIPIENT": "Opens the add recipient screen",
  "remi.handoff.CLASSIC_SEND": "Opens the send money screen",
  "remi.handoff.KYC_UPGRADE": "Opens identity checks",
  "remi.handoff.SET_PIN": "Opens PIN setup",
  "remi.handoff.ENABLE_MFA": "Opens authenticator setup",
} as const;
