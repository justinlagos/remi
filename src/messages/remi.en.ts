/**
 * Copy: Remi, the conversational payments agent: chat home, cards, composer (src/app/(app)/remi, src/components/remi).
 * Merged into `en` (src/messages/en.ts) and read through `t()`. Keys are namespaced
 * "remi." so feature files never collide.
 */
export const remiEn = {
  /* the screen */
  "remi.title": "Remi",
  "remi.aiLabel": "AI assistant",
  "remi.speakerRemi": "Remi, AI assistant:",
  "remi.speakerYou": "You:",
  "remi.conversation": "Conversation with Remi",
  "remi.loading": "Loading the conversation",
  "remi.loadFailed": "This conversation did not load",

  /* rates */
  "remi.rates.label": "Today's rates",
  "remi.rates.today": "Today's rate, {source} to {target}",
  "remi.rates.pair": "1 {source} = {rate} {target}",
  "remi.rates.short": "{source} to {target} {rate}",
  "remi.rates.others": "Other rates",
  "remi.rates.asOf": "at {time}",
  "remi.rates.indicative": "Indicative at {time}",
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

  /* the empty thread: Remi says hello */
  "remi.greet.heading": "New conversation with Remi",
  "remi.greet.morning": "Good morning, {name}.",
  "remi.greet.afternoon": "Good afternoon, {name}.",
  "remi.greet.evening": "Good evening, {name}.",
  "remi.greet.anonymous": "Hello.",
  "remi.greet.body": "I can pay the people you've saved, check today's rate or find a transfer. Who would you like to pay?",
  "remi.greet.trust": "Nothing is paid until you check the slip and confirm with your PIN.",
  "remi.meet.try": "Try one of these",
  /* the home, under the hello: people and transfers not finished yet */
  "remi.home.people": "Pay someone again",
  "remi.home.peopleAll": "All recipients",
  "remi.home.pay": "Send money to {name}",
  "remi.home.payLabel": "{short}: ask Remi to send money to {name}",
  "remi.home.peopleLoading": "Loading the people you pay",
  "remi.home.peopleEmpty": "No one saved yet. Tell Remi who to pay, or",
  "remi.home.peopleAdd": "add a recipient",
  "remi.home.peopleFailed": "Your recipients didn't load.",
  "remi.home.moving": "In progress",
  "remi.home.movingAll": "All activity",
  "remi.home.movingLoading": "Loading transfers in progress",
  "remi.home.movingFailed": "Your transfers in progress didn't load.",

  /* the composer */
  "remi.composer.label": "Message Remi",
  "remi.composer.placeholder": "Ask Remi to send money",
  "remi.composer.send": "Send message",
  "remi.composer.mic": "Speak instead of typing",
  "remi.composer.micHint": "To speak instead of typing, use the microphone on your keyboard. Remi turns what you say into text in the field.",
  "remi.composer.busy": "Remi is replying",
  "remi.composer.note": "Remi can make mistakes. Check each slip.",
  "remi.suggestions": "Suggestions",

  /* streaming and errors */
  "remi.stream.failed": "Remi could not reply",
  "remi.stream.retry": "Send again",
  "remi.unavailable.title": "Remi is not available right now",
  "remi.unavailable.body": "You can still send money with the classic screens.",
  "remi.unavailable.action": "Send money",
  "remi.statusFailed": "Remi's status did not load. You can still send money with the classic screens.",

  /* cards: shared */
  "remi.card.failed": "This card did not load",

  /* payment slip */
  "remi.slip.loading": "Loading the payment slip",
  "remi.slip.replaced": "This slip was updated. The latest version is further down.",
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
