import { CAFE_INFO } from "./constants";

export type PolicyId =
  | "privacy"
  | "cookies"
  | "terms"
  | "refunds"
  | "allergens"
  | "ai";

export interface PolicySection {
  heading: string;
  body: readonly string[];
}

export interface PolicyDoc {
  id: PolicyId;
  shortTitle: string;
  title: string;
  updatedAt: string;
  intro: string;
  sections: readonly PolicySection[];
}

export const POLICY_UPDATED_DATE = "December 2026";

export const POLICIES: readonly PolicyDoc[] = [
  {
    id: "privacy",
    shortTitle: "Privacy",
    title: "Privacy Policy",
    updatedAt: POLICY_UPDATED_DATE,
    intro: `${CAFE_INFO.name} (${CAFE_INFO.shortAddress}) respects your privacy. This website is designed to help you browse our menu, check prices, explore café photos, and connect with us on WhatsApp or Instagram with minimal data collection.`,
    sections: [
      {
        heading: "1. Information We Collect",
        body: [
          "You can browse the entire menu without signing in. When you choose to log in (via Google Sign-In or Email/Password) to place an online order, we store your name, email, phone number, delivery address, and order history securely in Firebase Firestore.",
          "We never collect or store bank/card numbers on this website—payments happen via Cash on Delivery, Google Pay / UPI, or at the café.",
          "Cookie preferences and your temporary Order Bag are stored locally inside your browser.",
        ],
      },
      {
        heading: "2. AI Menu Assistant Data",
        body: [
          "When you ask a question inside the Ask Price AI chat, your message and recent chat context are sent securely to our server solely to generate a menu answer.",
          "AI requests are processed without storing chat histories on our database, and we ask that you do not share sensitive personal details (such as bank, card, or ID numbers) inside the chat.",
        ],
      },
      {
        heading: "3. Third-Party Services",
        body: [
          "External links on this site—such as WhatsApp, Instagram, and Google Maps—are operated by third parties with their own privacy policies.",
          "Our optional Instagram Reel preview loads directly from Instagram only when third-party media cookies are allowed in your Cookie Settings.",
        ],
      },
      {
        heading: "4. Contact for Privacy Requests",
        body: [
          `For any questions about this policy or your information, contact ${CAFE_INFO.name} at ${CAFE_INFO.phone} or visit us at ${CAFE_INFO.address}.`,
        ],
      },
    ],
  },
  {
    id: "cookies",
    shortTitle: "Cookies",
    title: "Cookie Policy",
    updatedAt: POLICY_UPDATED_DATE,
    intro:
      "We use minimal browser storage and optional third-party media controls so you stay in charge of your browsing experience on Fursat Café.",
    sections: [
      {
        heading: "1. Essential Storage (Always Active)",
        body: [
          "Used to remember your cookie consent choice so the banner does not reappear on every visit, and to keep basic page functions such as menu filtering and your temporary order bag working smoothly.",
          "These items do not track you across other websites and cannot be turned off inside Cookie Settings.",
        ],
      },
      {
        heading: "2. Preferences & Analytics (Optional)",
        body: [
          "Optional preference storage helps keep your interface choices consistent between visits. This site does not run cross-site advertising trackers or sell browsing data.",
        ],
      },
      {
        heading: "3. Third-Party Media (Optional)",
        body: [
          "When enabled, this site embeds our official Instagram Reel player from instagram.com. Instagram may set its own cookies or collect device information according to Meta's Cookie Policy.",
          "If you decline third-party media, the Instagram embed stays paused and you can still open the Reel directly on Instagram via the link button.",
        ],
      },
      {
        heading: "4. Managing Your Preferences",
        body: [
          "You can update or withdraw your cookie choices at any time by clicking \"Cookie Settings\" in the footer of this page, or by clearing cookies and site data in your browser settings.",
        ],
      },
    ],
  },
  {
    id: "terms",
    shortTitle: "Terms",
    title: "Terms & Conditions",
    updatedAt: POLICY_UPDATED_DATE,
    intro: `By browsing the ${CAFE_INFO.name} website or placing a dine-in or takeaway inquiry, you agree to the following simple terms.`,
    sections: [
      {
        heading: "1. Menu Prices & Availability",
        body: [
          "Food prices displayed on this site reflect our printed café menu card in Indian Rupees (INR ₹). Items marked \"Ask\" or \"Price on confirm\" (such as select coffee, shakes, and seasonal drinks) are confirmed directly at the counter or on WhatsApp.",
          "Menu items, ingredients, and prices may change without prior notice based on availability. Final billing is always confirmed at the café before preparation.",
        ],
      },
      {
        heading: "2. WhatsApp Inquiries & Orders",
        body: [
          "Sending your Order Bag to WhatsApp prepares a convenient order request—it is confirmed only after our team replies to confirm item availability, final total, and preparation time.",
          `We operate ${CAFE_INFO.timings}. Payments are accepted in Cash and Google Pay at the café.`,
        ],
      },
      {
        heading: "3. Café Etiquette & Parking",
        body: [
          "We are a family-friendly café with relaxed indoor seating. Please respect other guests, café seating, and staff while visiting.",
        ],
      },
      {
        heading: "4. Website Content & Accuracy",
        body: [
          "All café photographs, menu listings, and brand graphics belong to Fursat Café. Please do not reuse or misrepresent our photos or pricing without permission.",
        ],
      },
    ],
  },
  {
    id: "refunds",
    shortTitle: "Refunds",
    title: "Refund & Cancellation Policy",
    updatedAt: POLICY_UPDATED_DATE,
    intro:
      "Because food and drinks are freshly prepared to order, cancellations and refunds follow these fair, straightforward guidelines.",
    sections: [
      {
        heading: "1. Cancelling a Request or Order",
        body: [
          `If you need to edit or cancel a WhatsApp takeaway/dine-in request, please message or call ${CAFE_INFO.phone} immediately before preparation begins.`,
          "Once cooking or blending has started, orders normally cannot be cancelled.",
        ],
      },
      {
        heading: "2. Wrong, Missing, or Quality Issues",
        body: [
          "If there is a mix-up with your order, a missing item, or a genuine freshness issue, please let our counter team know right away during your visit (or send a quick photo on WhatsApp for takeaway orders the same day).",
          "We will gladly prepare a replacement item or issue a fair adjustment on your bill.",
        ],
      },
      {
        heading: "3. Refund Mode",
        body: [
          "Approved refunds are settled directly at the café via Cash or Google Pay matching your original payment method. Please keep your bill or UPI transaction reference handy.",
        ],
      },
    ],
  },
  {
    id: "allergens",
    shortTitle: "Allergens",
    title: "Food Safety & Allergen Notice",
    updatedAt: POLICY_UPDATED_DATE,
    intro:
      "Your health and comfort matter to us. Please read this notice before ordering if you have food allergies or dietary requirements.",
    sections: [
      {
        heading: "1. Common Allergens",
        body: [
          "Our kitchen prepares items containing dairy (cheese, milk, cream, butter), gluten/wheat (burger buns, pizza bases, pasta, garlic bread, wraps, momos), soy, nuts (hazelnut, peanut/chocolate toppings), and sesame seeds.",
          "Shared surfaces, fryers, and utensils are used across multiple menu items, so we cannot guarantee a 100% allergen-free or gluten-free environment.",
        ],
      },
      {
        heading: "2. Tell Us Before Ordering",
        body: [
          `Always inform our staff at the counter—or add a note in your WhatsApp order (${CAFE_INFO.phone})—about any allergies, spice preferences, or dietary restrictions before we prepare your food.`,
        ],
      },
      {
        heading: "3. Freshness & Storage",
        body: [
          "Takeaway burgers, fries, pizzas, and cold beverages are best enjoyed fresh upon pickup.",
        ],
      },
    ],
  },
  {
    id: "ai",
    shortTitle: "AI Notice",
    title: "AI Menu Assistant Notice",
    updatedAt: POLICY_UPDATED_DATE,
    intro:
      "Our Ask Price AI helper answers quick questions about menu items, printed prices, timings, and café details in Hindi, Hinglish, or English.",
    sections: [
      {
        heading: "1. Informational Guidance Only",
        body: [
          "AI replies are meant for quick convenience and are grounded on our printed café menu card. Occasional phrasing errors or outdated seasonal details are possible.",
          "Always confirm final prices (especially for beverages, shakes, and specials), allergen safety, and order availability directly with our staff or on WhatsApp.",
        ],
      },
      {
        heading: "2. Safe Usage",
        body: [
          "Do not enter passwords, payment details, personal ID numbers, or confidential information inside the AI chat.",
          "Automated rate limits are enabled to keep the assistant responsive and fair for all guests.",
        ],
      },
      {
        heading: "3. Human Support Anytime",
        body: [
          `Prefer speaking directly with us? Call or WhatsApp ${CAFE_INFO.name} at ${CAFE_INFO.phone} (${CAFE_INFO.timings}).`,
        ],
      },
    ],
  },
];

export const POLICY_BY_ID: Record<PolicyId, PolicyDoc> = POLICIES.reduce(
  (acc, policy) => {
    acc[policy.id] = policy;
    return acc;
  },
  {} as Record<PolicyId, PolicyDoc>,
);
