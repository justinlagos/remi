/**
 * Invented recipients for the example phone screens, the same invented names the mock backend
 * uses. Never put real people or account details here. The screens say they are examples.
 */
export type ExampleRecipient = { name: string; currency: string; bankName: string; accountEnding: string };

export const EXAMPLE_RECIPIENTS: readonly ExampleRecipient[] = [
  { name: "Ada Example", currency: "NGN", bankName: "Sample Bank", accountEnding: "4821" },
  { name: "Chidi Sample", currency: "NGN", bankName: "Test Bank", accountEnding: "7730" },
  { name: "Ben Placeholder", currency: "GBP", bankName: "Demo Bank", accountEnding: "1099" },
  { name: "Dana Mock", currency: "EUR", bankName: "Muster Bank", accountEnding: "5512" },
  { name: "Elif Demo", currency: "USD", bankName: "Example Bank", accountEnding: "0246" },
];

/** The recipient the example transfer goes to. */
export const EXAMPLE_RECIPIENT = EXAMPLE_RECIPIENTS[0]!;

/** The currency the example is sent from, shown beside the amount before the quote arrives. */
export const EXAMPLE_SOURCE = "GBP";
