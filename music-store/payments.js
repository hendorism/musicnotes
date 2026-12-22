/* Public payment destinations only. Never put merchant secrets here.
   Use fixed-price hosted links for each score and license, keyed by folder slug.
   Each entry is { solo: { cents: 100, paypal: "https://...", card: "https://..." }, ... }.
   The card URL can be the same PayPal hosted link if guest cards are enabled.
   Zelle payments are verified in the receiving bank account. */
window.musicPayments = {
  licenseCheckout: null, // PayPal hosted link with three priced license variants and a required title.
  venmo: "https://venmo.com/code?user_id=2177255539212288660&created=1743794426",
  zelle: null, // {recipient: "enrolled address or number", name: "bank display name"}
  hosted: {}
};
