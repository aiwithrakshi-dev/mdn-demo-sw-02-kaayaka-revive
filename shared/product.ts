export const APP_NAME = "Kaayaka Revive";
export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const DEMO_PASSWORD = "Demo@12345";
export const DEMO_ACCOUNTS = [
  { email: "admin@kaayaka.demo", role: "platform_admin", org: "all" },
  { email: "owner@coolbreeze.demo", role: "owner", org: "coolbreeze" },
  {
    email: "manager@coolbreeze.demo",
    role: "sales_manager",
    org: "coolbreeze",
  },
  { email: "arun@coolbreeze.demo", role: "sales_rep", org: "coolbreeze" },
  { email: "dispatch@coolbreeze.demo", role: "dispatcher", org: "coolbreeze" },
  { email: "owner@suryakiran.demo", role: "owner", org: "suryakiran-solar" },
  {
    email: "deepa@suryakiran.demo",
    role: "sales_rep",
    org: "suryakiran-solar",
  },
  { email: "owner@mane.demo", role: "owner", org: "mane-interiors" },
] as const;
export const BUSINESS_TYPES = [
  "hvac",
  "solar",
  "interiors",
  "plumbing_electrical",
] as const;
export const TYPE_TERMS: Record<
  string,
  { visit: string; jobs: string[]; min: number; max: number }
> = {
  hvac: {
    visit: "Inspection",
    jobs: [
      "Split AC installation",
      "AMC plan",
      "Duct cleaning",
      "VRF quote for offices",
    ],
    min: 3000,
    max: 150000,
  },
  solar: {
    visit: "Site survey",
    jobs: [
      "3 kW rooftop",
      "5 kW rooftop",
      "10 kW rooftop",
      "Hybrid with battery",
      "Panel cleaning plan",
    ],
    min: 180000,
    max: 650000,
  },
  interiors: {
    visit: "Measurement visit",
    jobs: [
      "Modular kitchen",
      "Wardrobes",
      "TV unit",
      "2BHK full interiors",
      "3BHK full interiors",
    ],
    min: 120000,
    max: 1800000,
  },
  plumbing_electrical: {
    visit: "Site check",
    jobs: ["Rewiring", "Bathroom fitting", "Inverter install"],
    min: 2000,
    max: 80000,
  },
};
export const OPT_OUT_KEYWORDS = [
  "stop",
  "unsubscribe",
  "no more messages",
  "ಬೇಡ",
  "ನಿಲ್ಲಿಸಿ",
  "बंद करो",
  "मत भेजो",
];
export const SEQUENCE_STOP_STATUSES = [
  "replied",
  "won",
  "lost",
  "visit_booked",
  "opted_out",
];
