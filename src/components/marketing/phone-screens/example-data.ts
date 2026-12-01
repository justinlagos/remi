/**
 * Invented recipients for the example phone screens, the same invented names the mock backend
 * uses. Never put real people or account details here. The screens say they are examples.
 */
export type ExampleRecipient = { name: string; currency: string; bankName: string; accountEnding: string };

export const EXAMPLE_RECIPIENTS: readonly ExampleRecipient[] = [
  { name: "Ada Example", currency: "NGN", bankName: "Sample Bank", accountEnding: "4821" },
  { name: "Chidi Sample", currency: "NGN", bankName: "Test Bank", accountEnding: "7730" },
  { name: "Bisi Example", currency: "NGN", bankName: "Demo Bank", accountEnding: "3318" },
  { name: "Michael Example", currency: "USD", bankName: "Example Bank", accountEnding: "9989" },
  { name: "Kofi Demo", currency: "GHS", bankName: "MTN Mobile Money", accountEnding: "5521" },
];

/** The two ways to pay for a transfer, as the mock lists them. */
export const EXAMPLE_PAYMENT_METHODS = [
  { label: "Visa ending 4242", icon: "card" },
  { label: "Bank transfer", icon: "bank" },
] as const;

/** The recipient the example transfer goes to. */
export const EXAMPLE_RECIPIENT = EXAMPLE_RECIPIENTS[0]!;

/** The currency the example is sent from, shown beside the amount before the quote arrives. */
export const EXAMPLE_SOURCE = "GBP";
