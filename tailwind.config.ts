import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1rem", md: "1.5rem", lg: "2rem" },
      screens: { "2xl": "1280px" },
    },
    extend: {
      colors: {
        /* Bảng màu Morandi / kem sữa / be / pastel của NEA Stationery */
        cream: {
          50: "#FDFBF7",
          100: "#FAF5EC",
          200: "#F4EBDB",
          300: "#EADBC2",
          400: "#DCC6A4",
        },
        brand: {
          DEFAULT: "#A98B6F",
          foreground: "#FFFFFF",
          soft: "#C9B39A",
          deep: "#7D6248",
          50: "#F8F3EE",
          100: "#EFE4D8",
          200: "#E0CDBB",
          300: "#CDB198",
          400: "#B89577",
          500: "#A98B6F",
          600: "#8E7257",
          700: "#725A44",
          800: "#574535",
          900: "#3E3126",
        },
        sage: {
          50: "#F4F6F2",
          100: "#E7ECE3",
          200: "#CFD9C7",
          300: "#B2C1A7",
          400: "#93A786",
          500: "#7A8F6D",
          600: "#617456",
          700: "#4C5B44",
        },
        blush: {
          50: "#FBF5F4",
          100: "#F6E9E6",
          200: "#EDD5CF",
          300: "#E0B9B0",
          400: "#D09A8F",
          500: "#BE7F72",
        },
        ink: {
          DEFAULT: "#3D3730",
          muted: "#7C746A",
          light: "#A59D92",
        },
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        sidebar: { DEFAULT: "hsl(var(--sidebar))", foreground: "hsl(var(--sidebar-foreground))" },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 8px)",
        xl: "calc(var(--radius) + 6px)",
        "2xl": "calc(var(--radius) + 14px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "serif"],
      },
      boxShadow: {
        soft: "0 2px 16px -4px rgba(102, 82, 62, 0.12)",
        card: "0 6px 24px -10px rgba(102, 82, 62, 0.18)",
        float: "0 12px 36px -12px rgba(102, 82, 62, 0.28)",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
        "fade-up": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "page-enter": {
          from: { opacity: "0", transform: "translate3d(0, 8px, 0)" },
          to: { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.22s cubic-bezier(0.22, 0.61, 0.36, 1)",
        "accordion-up": "accordion-up 0.22s cubic-bezier(0.22, 0.61, 0.36, 1)",
        "fade-up": "fade-up 0.24s cubic-bezier(0.22, 0.61, 0.36, 1) both",
        "page-enter": "page-enter 0.22s cubic-bezier(0.22, 0.61, 0.36, 1) both",
      },
      /* Easing mềm dùng chung cho micro-interaction: ease-soft */
      transitionTimingFunction: {
        soft: "cubic-bezier(0.22, 0.61, 0.36, 1)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
