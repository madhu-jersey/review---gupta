import type { Business } from "@/lib/types";

/**
 * All clients live here. Add a new client = add one entry and redeploy.
 * Logos go in /public/logos/ (square PNG, ≥ 600 px) and are referenced as "/logos/<file>".
 */
export const BUSINESSES: Business[] = [
  {
    slug: "gupta-jewellers-bhimavaram",
    name: "Gupta Jewellers",
    logo: null,
    city: "Bhimavaram",
    category: "Jewellery store",
    personName: "Gupta",
    placeId: "ChIJxTHqXLzTNzoRw1Y1DhVuzNQ",
    brandColor: "#7A1F2B",
    accentColor: "#C9A227",
    defaultLang: "en", // no Telugu/Hindi line on the printed stand
    isActive: true,
    services: [
      { id: "gold", en: "Gold jewellery", te: "బంగారు ఆభరణాలు", hi: "सोने के गहने" },
      { id: "bridal", en: "Bridal & wedding sets", te: "పెళ్లి నగలు", hi: "शादी के सेट" },
      { id: "diamond", en: "Diamond jewellery", te: "వజ్రాభరణాలు", hi: "हीरे के गहने" },
      { id: "silver", en: "Silver items", te: "వెండి వస్తువులు", hi: "चांदी का सामान" },
      { id: "coins", en: "Gold coins", te: "బంగారు నాణేలు", hi: "सोने के सिक्के" },
      { id: "custom", en: "Custom design order", te: "కస్టమ్ డిజైన్", hi: "कस्टम डिज़ाइन" },
      { id: "exchange", en: "Old gold exchange", te: "పాత బంగారం మార్పిడి", hi: "पुराना सोना एक्सचेंज" },
      { id: "repair", en: "Repair & polishing", te: "రిపేర్ & పాలిష్", hi: "मरम्मत और पॉलिश" },
      { id: "browsing", en: "Just browsing", te: "చూడటానికి వచ్చాను", hi: "बस देखने आया" },
    ],
  },
];
