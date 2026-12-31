import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { createEnquiry } from "../api";
import {
  COMPANY_EMAIL,
  FACTORY_VIDEOS,
  GALLERY_FILTERS,
  GALLERY_ITEMS,
  GSTIN,
  HIGHLIGHTS,
  MARQUEE_ITEMS,
  PRIMARY_WA,
  PRODUCTS,
  PROMO_ADS,
  SECONDARY_WA,
  SIZE_DATA,
} from "../data/siteData";

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.82 14.07c-.24.68-1.41 1.31-1.94 1.39-.5.07-1.12.1-1.8-.11-.42-.13-.95-.31-1.63-.6-2.87-1.24-4.74-4.13-4.88-4.32-.14-.19-1.16-1.55-1.16-2.95 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36h.55c.18 0 .42-.07.65.5.24.57.81 1.97.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.3-.12.58.17.29.74 1.22 1.59 1.98 1.09.97 2.02 1.27 2.31 1.42.29.14.45.12.62-.07.17-.19.71-.83.9-1.12.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.21.55.33.07.12.07.69-.17 1.36z" />
  </svg>
);

const CURRENT_YEAR = new Date().getFullYear();

const INITIAL_FORM = {
  custName: "",
  custPhone: "",
  custEmail: "",
  productType: "LDPE Covers",
  sizeSpec: "",
  micronSpec: "",
  qtySpec: "",
  citySpec: "",
  custMessage: "",
  waTarget: PRIMARY_WA,
};

export default function HomePage() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("standard");
  const [selectedSize, setSelectedSize] = useState(SIZE_DATA.standard.items[0].size);
  const [galleryFilter, setGalleryFilter] = useState("all");
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [waPopupOpen, setWaPopupOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const toastTimerRef = useRef(null);

  // Enquiry form state
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState(null); // { kind: 'ok'|'warn', title, text, refId }
  const [lastSummary, setLastSummary] = useState("");

  const nameInputRef = useRef(null);
  const enquirySectionRef = useRef(null);

  function showToast(message) {
    setToastMsg(message);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(""), 2600);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(toastTimerRef.current);
    };
  }, []);

  const visibleGallery = useMemo(() => {
    if (galleryFilter === "all") return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((item) => item.cat === galleryFilter);
  }, [galleryFilter]);

  useEffect(() => {
    if (lightboxIndex === null) {
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowLeft") {
        setLightboxIndex((idx) =>
          idx === null ? null : (idx - 1 + visibleGallery.length) % visibleGallery.length
        );
      }
      if (e.key === "ArrowRight") {
        setLightboxIndex((idx) => (idx === null ? null : (idx + 1) % visibleGallery.length));
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [lightboxIndex, visibleGallery.length]);

  async function copyText(value, successMessage) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const temp = document.createElement("textarea");
      temp.value = value;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      temp.remove();
    }
    showToast(successMessage || `Copied: ${value}`);
  }

  function handleTabChange(tabKey) {
    setActiveTab(tabKey);
    setSelectedSize(SIZE_DATA[tabKey].items[0].size);
  }

  function scrollToEnquiry(productName, sizeVal, micronVal) {
    setForm((prev) => ({
      ...prev,
      productType: productName || prev.productType,
      sizeSpec: sizeVal !== undefined ? sizeVal : prev.sizeSpec,
      micronSpec: micronVal !== undefined ? micronVal : prev.micronSpec,
    }));
    if (enquirySectionRef.current) {
      enquirySectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        nameInputRef.current?.focus({ preventScroll: true });
      }, 550);
    }
    showToast(`Selected: ${productName}${sizeVal ? " — " + sizeVal : ""}`);
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function buildSummary() {
    const name = form.custName.trim();
    const phone = form.custPhone.trim();
    const email = form.custEmail.trim();
    const product = form.productType;
    const size = form.sizeSpec.trim();
    const micron = form.micronSpec.trim();
    const qty = form.qtySpec.trim();
    const city = form.citySpec.trim();
    const notes = form.custMessage.trim();

    if (!name || !phone) {
      setFormError("Please enter your Name / Company and Phone / WhatsApp number.");
      return null;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError("Please enter a valid email address.");
      return null;
    }

    setFormError("");

    const lines = [
      "*NEW CUSTOMER ENQUIRY — VR PACKTECH INDUSTRIES*",
      `Name / Company: ${name}`,
      `Phone / WhatsApp: ${phone}`,
    ];
    if (email) lines.push(`Email: ${email}`);
    lines.push(`Product: ${product}`);
    if (size) lines.push(`Size: ${size}`);
    if (micron) lines.push(`Thickness / Micron: ${micron}`);
    if (qty) lines.push(`Estimated Qty: ${qty}`);
    if (city) lines.push(`Delivery City: ${city}`);
    if (notes) lines.push(`Notes: ${notes}`);

    const summary = lines.join("\n");
    setLastSummary(summary);

    return {
      payload: {
        name,
        phone,
        email,
        product,
        size,
        micron,
        quantity: qty,
        city,
        notes,
        waTarget: form.waTarget,
      },
      summary,
    };
  }

  async function saveAndLaunch(channel) {
    const built = buildSummary();
    if (!built || submitting) return;

    setSubmitting(true);
    let savedEnquiry = null;
    let saveError = "";

    try {
      const response = await createEnquiry({
        ...built.payload,
        channel,
        waTarget: channel === "whatsapp" ? built.payload.waTarget : null,
      });
      savedEnquiry = response.enquiry;
    } catch (err) {
      saveError =
        err?.response?.data?.error ||
        "Could not save to server database right now (you can still send directly).";
    } finally {
      setSubmitting(false);
    }

    const refSuffix = savedEnquiry?.id ? ` (Ref: #VRP-${savedEnquiry.id})` : "";
    const finalText = savedEnquiry?.id
      ? `${built.summary}\nRef ID: #VRP-${savedEnquiry.id}`
      : built.summary;
    setLastSummary(finalText);

    if (channel === "web") {
      if (savedEnquiry) {
        setForm(INITIAL_FORM);
        setSubmitState({
          kind: "ok",
          refId: `#VRP-${savedEnquiry.id}`,
          title: "Enquiry Saved Successfully!",
          text: `Your ${built.payload.product} enquiry for ${built.payload.name} has been saved${refSuffix}. Our team will contact you shortly on ${built.payload.phone}.`,
        });
        showToast(`Enquiry saved! Ref #VRP-${savedEnquiry.id}`);
      } else {
        setSubmitState({
          kind: "warn",
          refId: null,
          title: "Could Not Save Enquiry",
          text: saveError,
        });
        showToast("Failed to save enquiry.");
      }
      return;
    }

    if (channel === "whatsapp") {
      const waUrl = `https://wa.me/${built.payload.waTarget}?text=${encodeURIComponent(finalText)}`;
      window.open(waUrl, "_blank", "noopener");

      setSubmitState({
        kind: savedEnquiry ? "ok" : "warn",
        refId: savedEnquiry?.id ? `#VRP-${savedEnquiry.id}` : null,
        title: savedEnquiry ? "Enquiry Saved & WhatsApp Launched!" : "WhatsApp Launched",
        text: savedEnquiry
          ? `Saved to our enquiry database${refSuffix} and opening WhatsApp (+${built.payload.waTarget}) with your ${built.payload.product} enquiry for ${built.payload.name}.`
          : `${saveError} Opening WhatsApp (+${built.payload.waTarget}) with your enquiry.`,
      });
      showToast(savedEnquiry ? `Saved #VRP-${savedEnquiry.id} & opened WhatsApp!` : "Opened WhatsApp!");
      return;
    }

    if (channel === "email") {
      const subject = `Customer Enquiry${refSuffix}: ${built.payload.product} — ${built.payload.name}`;
      const body = finalText.replace(/\*/g, "");
      window.location.href = `mailto:${COMPANY_EMAIL}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(body)}`;

      setSubmitState({
        kind: savedEnquiry ? "ok" : "warn",
        refId: savedEnquiry?.id ? `#VRP-${savedEnquiry.id}` : null,
        title: savedEnquiry ? "Enquiry Saved & Email Ready!" : "Email Client Opened",
        text: savedEnquiry
          ? `Saved to our enquiry database${refSuffix} and opening your email client to send to ${COMPANY_EMAIL}.`
          : `${saveError} Opening your email client to send to ${COMPANY_EMAIL}.`,
      });
      showToast(savedEnquiry ? `Saved #VRP-${savedEnquiry.id} & opened Email!` : "Opening Email Client...");
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    saveAndLaunch("whatsapp");
  }

  const activeSizeGroup = SIZE_DATA[activeTab];
  const activeWaSizeMsg = `Hello VR Packtech Industries, I would like a quote for ${activeSizeGroup.product} — Size: ${selectedSize} inches (${activeSizeGroup.defaultMicron}).`;
  const activeWaSizeHref = `https://wa.me/${PRIMARY_WA}?text=${encodeURIComponent(activeWaSizeMsg)}`;

  const currentLightboxItem =
    lightboxIndex !== null && visibleGallery[lightboxIndex] ? visibleGallery[lightboxIndex] : null;

  return (
    <>
      {/* Top Utility Bar */}
      <div className="topbar">
        <div className="container topbar-inner">
          <div className="topbar-group">
            <span className="gst-pill">GSTIN: {GSTIN}</span>
            <span className="topbar-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              Poorandam Palayam, Sulur, Coimbatore - 641669
            </span>
          </div>
          <div className="topbar-group">
            <a className="topbar-item" href="tel:+919095909742">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              +91 9095909742
            </a>
            <a className="topbar-item" href="tel:+919095989595">
              +91 9095989595
            </a>
            <a className="topbar-item" href={`mailto:${COMPANY_EMAIL}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              {COMPANY_EMAIL}
            </a>
          </div>
        </div>
      </div>

      {/* Sticky Navigation */}
      <header className={`site-header${scrolled ? " scrolled" : ""}`} id="siteHeader">
        <div className="container nav-wrap">
          <a className="brand" href="#home" aria-label="VR Packtech Industries Home">
            <span className="brand-logo-box">
              <img src="/assets/logo.jpeg" alt="VR Packtech Industries Logo" />
            </span>
            <span className="brand-text">
              <span className="brand-name">VR PACKTECH</span>
              <span className="brand-sub">Industries • Coimbatore</span>
            </span>
          </a>

          <nav aria-label="Primary Navigation">
            <ul className={`nav-links${menuOpen ? " open" : ""}`} id="navLinks">
              {[
                { href: "#home", label: "Home" },
                { href: "#products", label: "Products" },
                { href: "#sizes", label: "Size Guide" },
                { href: "#ads", label: "Promo Ads" },
                { href: "#factory", label: "Factory Videos" },
                { href: "#gallery", label: "Gallery" },
                { href: "#enquiry", label: "Enquiry" },
              ].map((item) => (
                <li key={item.href}>
                  <a href={item.href} onClick={() => setMenuOpen(false)}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="nav-actions">
            <a
              className="btn btn-whatsapp btn-sm btn-wa-nav"
              href={`https://wa.me/${PRIMARY_WA}?text=Hello%20VR%20Packtech%20Industries%2C%20I%20would%20like%20to%20enquire%20about%20your%20LDPE%20packaging%20products.`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
            <button
              className="menu-toggle"
              id="menuToggle"
              type="button"
              aria-label="Toggle Menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="hero" id="home">
          <div className="container hero-grid">
            <div>
              <div className="hero-badge">
                <span className="dot" />
                Direct Manufacturer • Sulur, Coimbatore
              </div>
              <h1>
                VR PACKTECH
                <span className="accent-black">INDUSTRIES</span>
              </h1>
              <p className="hero-lead">
                Reliable manufacturer &amp; bulk supplier of crystal-clear{" "}
                <strong>LDPE Covers</strong>, <strong>Custom Size LDPE</strong>,{" "}
                <strong>LDPE Bags</strong>, and heavy-duty <strong>LDPE Sheet Rolls</strong>. Built
                in-house on blown-film extrusion lines for consistent clarity, strength, and
                accurate gauge.
              </p>
              <div className="hero-ctas">
                <a className="btn btn-dark" href="#enquiry">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  Customer Enquiry
                </a>
                <a
                  className="btn btn-whatsapp"
                  href={`https://wa.me/${PRIMARY_WA}?text=Hello%20VR%20Packtech%20Industries%2C%20I%20need%20a%20quote%20for%20LDPE%20products.`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon />
                  Chat on WhatsApp
                </a>
                <a className="btn btn-outline-light" href="tel:+919095909742">
                  Call +91 9095909742
                </a>
              </div>
              <div className="hero-chips">
                <span className="hero-chip">LDPE Covers</span>
                <span className="hero-chip">Custom Size (60 Micron+)</span>
                <span className="hero-chip">LDPE Bags (3×4 to 16×20)</span>
                <span className="hero-chip">LDPE Sheet Rolls</span>
                <span className="hero-chip">GST Verified</span>
              </div>
            </div>

            <div className="hero-visual">
              <div className="hero-float-stat">
                <strong>37.5+ kg</strong>
                <span>Heavy-Duty LDPE Rolls</span>
              </div>
              <figure className="hero-photo tall">
                <img
                  src="/assets/images/factory-machine-roll.jpeg"
                  alt="Blown film extrusion machine winding clear LDPE roll at VR Packtech Industries"
                />
                <figcaption>In-House Blown Film Plant</figcaption>
              </figure>
              <figure className="hero-photo">
                <img
                  src="/assets/images/ldpe-bags-clean-sizes.jpeg"
                  alt="Range of LDPE bags from 3x4 to 16x20 inches"
                />
                <figcaption>3×4&quot; to 16×20&quot; Ready Sizes</figcaption>
              </figure>
              <figure className="hero-photo">
                <img
                  src="/assets/images/ldpe-sheet-roll-scale.jpeg"
                  alt="LDPE sheet roll weighed on calibrated digital scale"
                />
                <figcaption>Precision Digital Weighing</figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Marquee Strip */}
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span className="marquee-item" key={`${item}-${idx}`}>
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* All-India Delivery */}
        <section className="section india-delivery-section" aria-labelledby="india-delivery-title">
          <div className="container">
            <div className="india-delivery-card">
              <div className="india-delivery-copy">
                <span className="eyebrow">From Coimbatore to India</span>
                <h2 id="india-delivery-title">
                  Packaging made here.
                  <span> Delivered across India.</span>
                </h2>
                <p>
                  We manufacture in Sulur, Coimbatore and arrange delivery for customers across
                  India. Tell us your location and requirements for a delivery quote.
                </p>
                <div className="india-delivery-badge">
                  <span aria-hidden="true" />
                  All-India delivery
                </div>
                <a className="btn btn-dark" href="#enquiry">
                  Get a Delivery Quote
                </a>
              </div>

              <div className="india-map-panel">
                <div className="india-map-caption">
                  <span>Dispatching nationwide</span>
                  <strong>SULUR, COIMBATORE <i aria-hidden="true" /> INDIA</strong>
                </div>
                <svg
                  className="india-delivery-map"
                  viewBox="0 0 360 430"
                  role="img"
                  aria-labelledby="india-map-title india-map-description"
                >
                  <title id="india-map-title">All-India delivery from Coimbatore</title>
                  <desc id="india-map-description">
                    Animated delivery routes connect Coimbatore with major cities across India.
                  </desc>
                  <defs>
                    <linearGradient id="india-map-fill" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fff4e8" />
                      <stop offset="100%" stopColor="#ffe0c2" />
                    </linearGradient>
                  </defs>
                  <path
                    className="india-map-land"
                    d="M78 69 96 53 122 45 144 50 163 43 183 51 204 57 222 63 243 59 260 70 278 77 291 91 307 102 318 119 307 133 293 143 283 157 272 168 264 184 247 193 242 211 237 230 226 247 222 267 214 288 205 311 198 334 191 355 185 378 176 400 167 380 157 359 150 340 138 325 130 306 117 289 107 269 96 251 85 235 77 215 66 200 55 185 50 167 57 150 63 132 70 115 72 96 80 81Z"
                  />

                  <g className="delivery-routes" aria-hidden="true">
                    <path className="delivery-route route-delhi" d="M172 338 Q128 225 137 104" />
                    <path className="delivery-route route-mumbai" d="M172 338 Q94 289 101 224" />
                    <path className="delivery-route route-ahmedabad" d="M172 338 Q82 250 88 181" />
                    <path className="delivery-route route-hyderabad" d="M172 338 Q144 292 164 245" />
                    <path className="delivery-route route-bengaluru" d="M172 338 Q140 323 154 292" />
                    <path className="delivery-route route-chennai" d="M172 338 Q203 326 194 305" />
                    <path className="delivery-route route-kolkata" d="M172 338 Q258 276 268 180" />
                  </g>

                  <g className="delivery-city">
                    <circle className="delivery-city-pulse" cx="137" cy="104" r="8" />
                    <circle className="delivery-city-dot" cx="137" cy="104" r="3.5" />
                    <text x="148" y="108">Delhi</text>
                  </g>
                  <g className="delivery-city">
                    <circle className="delivery-city-pulse" cx="88" cy="181" r="8" />
                    <circle className="delivery-city-dot" cx="88" cy="181" r="3.5" />
                    <text x="39" y="174">Ahmedabad</text>
                  </g>
                  <g className="delivery-city">
                    <circle className="delivery-city-pulse" cx="101" cy="224" r="8" />
                    <circle className="delivery-city-dot" cx="101" cy="224" r="3.5" />
                    <text x="51" y="239">Mumbai</text>
                  </g>
                  <g className="delivery-city">
                    <circle className="delivery-city-pulse" cx="164" cy="245" r="8" />
                    <circle className="delivery-city-dot" cx="164" cy="245" r="3.5" />
                    <text x="174" y="249">Hyderabad</text>
                  </g>
                  <g className="delivery-city">
                    <circle className="delivery-city-pulse" cx="154" cy="292" r="8" />
                    <circle className="delivery-city-dot" cx="154" cy="292" r="3.5" />
                    <text x="91" y="300">Bengaluru</text>
                  </g>
                  <g className="delivery-city">
                    <circle className="delivery-city-pulse" cx="194" cy="305" r="8" />
                    <circle className="delivery-city-dot" cx="194" cy="305" r="3.5" />
                    <text x="204" y="312">Chennai</text>
                  </g>
                  <g className="delivery-city">
                    <circle className="delivery-city-pulse" cx="268" cy="180" r="8" />
                    <circle className="delivery-city-dot" cx="268" cy="180" r="3.5" />
                    <text x="278" y="184">Kolkata</text>
                  </g>
                  <g className="delivery-hub">
                    <circle className="delivery-hub-pulse" cx="172" cy="338" r="14" />
                    <circle className="delivery-hub-dot" cx="172" cy="338" r="6" />
                    <text x="185" y="355">Coimbatore</text>
                  </g>
                </svg>
                <div className="india-map-legend">
                  <span><i aria-hidden="true" /> Manufacturing &amp; dispatch hub</span>
                  <span><i aria-hidden="true" /> Delivery routes</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Products Section */}
        <section className="section section-orange-light" id="products">
          <div className="container">
            <div className="highlights-grid">
              {HIGHLIGHTS.map((h) => (
                <div className="highlight-card" key={h.value}>
                  <strong>{h.value}</strong>
                  <span>{h.label}</span>
                  <small>{h.sub}</small>
                </div>
              ))}
            </div>

            <div className="section-head">
              <span className="eyebrow">Our Products</span>
              <h2>High-Clarity LDPE Packaging Solutions</h2>
              <p>
                Every cover, bag, and roll is extruded and heat-sealed in our Coimbatore unit for
                reliable industrial, garment, hardware, food-grade outer, and export packaging.
              </p>
            </div>

            <div className="products-grid">
              {PRODUCTS.map((product) => (
                <article className="product-card" key={product.title}>
                  <div className="product-media">
                    <img src={product.image} alt={product.alt} />
                    <span className="product-tag">{product.tag}</span>
                  </div>
                  <div className="product-body">
                    <div>
                      <h3>{product.title}</h3>
                      <p>
                        {product.description}
                        {product.strongSuffix ? <strong>{product.strongSuffix}.</strong> : null}
                      </p>
                      <ul className="spec-list">
                        {product.specs.map((spec) => (
                          <li key={spec}>{spec}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="product-actions">
                      <button
                        className="btn btn-orange btn-sm"
                        type="button"
                        onClick={() => scrollToEnquiry(product.selectValue)}
                      >
                        {product.ctaLabel}
                      </button>
                      <a
                        className="btn btn-whatsapp btn-sm"
                        href={product.waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        WhatsApp Quote
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Size Chart */}
        <section className="section section-orange-mid" id="sizes">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Interactive Size Guide</span>
              <h2>Pick a Size &amp; Request Instant Quote</h2>
              <p>
                Click any standard or custom 60-micron size below to pre-fill our Customer Enquiry
                form or start an instant WhatsApp conversation with that exact specification.
              </p>
            </div>

            <div className="size-panel">
              <div className="tabs" role="tablist" aria-label="LDPE Size Categories">
                <button
                  className={`tab-btn${activeTab === "standard" ? " active" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "standard"}
                  onClick={() => handleTabChange("standard")}
                >
                  Standard LDPE Bags (3×4 to 16×20)
                </button>
                <button
                  className={`tab-btn${activeTab === "custom60" ? " active" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "custom60"}
                  onClick={() => handleTabChange("custom60")}
                >
                  Custom 60 Micron Series (8×4.5 to 15×4.5)
                </button>
              </div>

              <div className="size-layout">
                <div>
                  <div className="size-chips">
                    {activeSizeGroup.items.map((item) => (
                      <button
                        key={item.size}
                        type="button"
                        className={`size-chip${selectedSize === item.size ? " selected" : ""}`}
                        onClick={() => setSelectedSize(item.size)}
                      >
                        <strong>{item.size}&quot;</strong>
                        <span>{item.note}</span>
                      </button>
                    ))}
                  </div>
                  <div className="size-note">
                    <strong>Selected:</strong> {activeSizeGroup.product} •{" "}
                    <strong>{selectedSize} inches</strong> ({activeSizeGroup.defaultMicron}). Click
                    below to add to your enquiry form or chat on WhatsApp.
                  </div>
                  <div style={{ marginTop: "1.15rem", display: "flex", flexWrap: "wrap", gap: "0.65rem" }}>
                    <button
                      className="btn btn-orange btn-sm"
                      type="button"
                      onClick={() =>
                        scrollToEnquiry(
                          activeSizeGroup.product,
                          `${selectedSize} inches`,
                          activeSizeGroup.defaultMicron
                        )
                      }
                    >
                      Add Selected Size to Enquiry
                    </button>
                    <a
                      className="btn btn-whatsapp btn-sm"
                      href={activeWaSizeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp Selected Size
                    </a>
                  </div>
                </div>

                <div className="size-preview-box">
                  <img src={activeSizeGroup.image} alt={activeSizeGroup.title} />
                  <div className="size-preview-caption">
                    <strong>{activeSizeGroup.title}</strong>
                    <span style={{ color: "#ffba8a", fontWeight: 700 }}>
                      In Stock / Made to Order
                    </span>
                  </div>
                </div>
              </div>

              <div className="custom-bar">
                <div>
                  <h4>Need a Totally Different Width, Length or Micron?</h4>
                  <p>
                    Share your sample size or exact specs (e.g., 18×24&quot; @ 80 micron) — we
                    manufacture custom orders directly at our Sulur plant.
                  </p>
                </div>
                <button
                  className="btn btn-white"
                  type="button"
                  onClick={() => scrollToEnquiry("Custom Size LDPE")}
                >
                  Customize My Size →
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Promotional Ads Section */}
        <section className="section section-orange-bold" id="ads">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Promotional Ads &amp; Assets</span>
              <h2>Ready-to-Share Campaign Posters &amp; Offers</h2>
              <p>
                Official orange-themed promotional ads crafted for VR Packtech Industries. Preview,
                download from our <code>assets/ads/</code> folder, or share directly on WhatsApp.
              </p>
            </div>

            <div className="promo-banner-wide">
              <div>
                <span className="ad-kicker">Factory Direct Ad • Coimbatore</span>
                <h3>Bulk LDPE Covers, Custom Sizes &amp; Sheet Rolls at Direct Manufacturer Rates</h3>
                <p>
                  Consistent clarity • Verified roll weights • Custom 60+ micron manufacturing • GST
                  billed supply (<strong>{GSTIN}</strong>) • Call <strong>+91 9095909742</strong>{" "}
                  / <strong>+91 9095989595</strong>.
                </p>
              </div>
              <div className="promo-banner-actions">
                <a className="btn btn-orange" href="#enquiry">
                  Get Today&apos;s Rate
                </a>
                <a
                  className="btn btn-whatsapp"
                  href={`https://wa.me/${PRIMARY_WA}?text=Hi%20VR%20Packtech%20Industries%2C%20please%20send%20today%27s%20bulk%20pricing%20for%20LDPE%20products.`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp Enquiry
                </a>
              </div>
            </div>

            <div className="ads-grid">
              {PROMO_ADS.map((ad) => (
                <article className="ad-card" key={ad.badge}>
                  <div className="ad-image-wrap">
                    <img
                      src={ad.image}
                      alt={ad.alt}
                      onError={(e) => {
                        if (e.currentTarget.getAttribute("src") !== ad.fallback) {
                          e.currentTarget.setAttribute("src", ad.fallback);
                        }
                      }}
                    />
                    <span className="ad-badge">{ad.badge}</span>
                  </div>
                  <div className="ad-meta">
                    <div>
                      <h4>{ad.title}</h4>
                      <p>{ad.description}</p>
                    </div>
                    <div className="ad-actions">
                      <a className="btn btn-dark btn-sm" href={ad.image} download>
                        Download Ad
                      </a>
                      <a
                        className="btn btn-whatsapp btn-sm"
                        href={ad.waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Enquire
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Live Factory & Videos Section */}
        <section className="section section-dark" id="factory">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Live Manufacturing</span>
              <h2>Inside Our Sulur Production Floor</h2>
              <p>
                Real production footage directly from VR Packtech Industries — watch our blown-film
                extrusion machine running crystal-clear LDPE film rolls in real time.
              </p>
            </div>

            <div className="factory-strip">
              <div className="factory-stat">
                <strong>Cygnet Blown-Film Plant</strong>
                <p>
                  High-clarity extrusion line running stable gauge control for sheets, tubing,
                  covers, and bags.
                </p>
              </div>
              <div className="factory-stat">
                <strong>Digital Quality Check</strong>
                <p>
                  Every finished roll is weighed on a calibrated Essae DS-215 digital scale before
                  dispatch.
                </p>
              </div>
              <div className="factory-stat">
                <strong>Coimbatore Location</strong>
                <p>
                  SF No 113/C2, Poorandam Palayam, Sulur Taluk — easy access for Tamil Nadu &amp;
                  interstate logistics.
                </p>
              </div>
            </div>

            <div className="videos-grid">
              {FACTORY_VIDEOS.map((video) => (
                <article className="video-card" key={video.src}>
                  <video controls playsInline preload="metadata" poster={video.poster}>
                    <source src={video.src} type="video/mp4" />
                    Your browser does not support video playback.
                  </video>
                  <div className="video-caption">
                    <h4>{video.title}</h4>
                    <p>{video.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Product & Factory Gallery */}
        <section className="section section-orange-light" id="gallery">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Asset Gallery</span>
              <h2>Real Product &amp; Machinery Photos</h2>
              <p>
                Tap any photo to inspect full resolution. All organized assets are stored neatly
                inside the project&apos;s <code>assets/</code> folder.
              </p>
            </div>

            <div className="gallery-filters" role="group" aria-label="Filter gallery images">
              {GALLERY_FILTERS.map((filter) => (
                <button
                  key={filter.key}
                  className={`filter-btn${galleryFilter === filter.key ? " active" : ""}`}
                  type="button"
                  onClick={() => {
                    setGalleryFilter(filter.key);
                    setLightboxIndex(null);
                  }}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="gallery-grid" id="galleryGrid">
              {visibleGallery.map((item, idx) => (
                <button
                  key={item.image}
                  className="gallery-item"
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                >
                  <img src={item.image} alt={item.alt} loading="lazy" />
                  <span className="gallery-overlay">
                    <strong>{item.title}</strong>
                    <span>{item.sub}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Customer Enquiry & Contact Section */}
        <section className="section section-orange-bold" id="enquiry" ref={enquirySectionRef}>
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Customer Enquiry</span>
              <h2>Get a Fast Quote via WhatsApp or Email</h2>
              <p>
                Fill in your product, size, micron, and quantity requirements — your enquiry is
                saved securely and we respond quickly with direct factory pricing from Coimbatore.
              </p>
            </div>

            <div className="enquiry-grid">
              {/* Contact Info Card */}
              <div className="contact-card">
                <div>
                  <div className="contact-brand-head">
                    <span className="brand-logo-box">
                      <img src="/assets/logo.jpeg" alt="VR Packtech Logo" />
                    </span>
                    <div>
                      <h3>VR PACKTECH INDUSTRIES</h3>
                      <span>GSTIN: {GSTIN}</span>
                    </div>
                  </div>

                  <div className="contact-list">
                    <div className="contact-row">
                      <span className="contact-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                      </span>
                      <div>
                        <small>Factory Address</small>
                        <strong>
                          SF No 113/C2, Poorandam Palayam,
                          <br />
                          Sulur Taluk, Coimbatore - 641669
                        </strong>
                      </div>
                    </div>

                    <div className="contact-row">
                      <span className="contact-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                      </span>
                      <div>
                        <small>Contact Numbers (Call / WhatsApp)</small>
                        <div>
                          <a href="tel:+919095909742">
                            <strong>+91 9095909742</strong>
                          </a>
                        </div>
                        <div>
                          <a href="tel:+919095989595">
                            <strong>+91 9095989595</strong>
                          </a>
                        </div>
                      </div>
                      <button
                        className="copy-mini"
                        type="button"
                        onClick={() => copyText("+91 9095909742, +91 9095989595")}
                      >
                        Copy
                      </button>
                    </div>

                    <div className="contact-row">
                      <span className="contact-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect width="20" height="16" x="2" y="4" rx="2" />
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                      </span>
                      <div>
                        <small>Email</small>
                        <a href={`mailto:${COMPANY_EMAIL}`}>
                          <strong>{COMPANY_EMAIL}</strong>
                        </a>
                      </div>
                      <button
                        className="copy-mini"
                        type="button"
                        onClick={() => copyText(COMPANY_EMAIL)}
                      >
                        Copy
                      </button>
                    </div>

                    <div className="contact-row">
                      <span className="contact-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <path d="M14 2v6h6M9 15h6M9 11h6" />
                        </svg>
                      </span>
                      <div>
                        <small>GSTIN Number</small>
                        <strong>{GSTIN}</strong>
                      </div>
                      <button
                        className="copy-mini"
                        type="button"
                        onClick={() => copyText(GSTIN)}
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                </div>

                <div className="contact-cta-strip">
                  <a
                    className="btn btn-whatsapp btn-sm"
                    href={`https://wa.me/${PRIMARY_WA}?text=Hello%20VR%20Packtech%20Industries%2C%20I%20would%20like%20to%20discuss%20my%20LDPE%20packaging%20requirement.`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp Line 1
                  </a>
                  <a
                    className="btn btn-whatsapp btn-sm"
                    href={`https://wa.me/${SECONDARY_WA}?text=Hello%20VR%20Packtech%20Industries%2C%20I%20would%20like%20to%20discuss%20my%20LDPE%20packaging%20requirement.`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp Line 2
                  </a>
                  <a
                    className="btn btn-outline-light btn-sm"
                    href="https://www.google.com/maps/search/?api=1&query=Poorandam+Palayam+Sulur+Coimbatore+641669"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Map →
                  </a>
                </div>
              </div>

              {/* Customer Enquiry Form */}
              <div className="enquiry-form-card">
                <h3>Customer Enquiry Form</h3>
                <p className="sub">
                  Submit your requirement directly on WhatsApp or Email in one click. Every enquiry
                  is also recorded for fast follow-up.
                </p>

                <form id="enquiryForm" onSubmit={handleFormSubmit} noValidate>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="custName">
                        Your Name / Company <span className="req">*</span>
                      </label>
                      <input
                        ref={nameInputRef}
                        id="custName"
                        name="custName"
                        type="text"
                        placeholder="e.g., Sri Lakshmi Exports"
                        value={form.custName}
                        onChange={(e) => updateField("custName", e.target.value)}
                        required
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="custPhone">
                        Phone / WhatsApp No. <span className="req">*</span>
                      </label>
                      <input
                        id="custPhone"
                        name="custPhone"
                        type="tel"
                        placeholder="e.g., +91 98XXXXXX10"
                        value={form.custPhone}
                        onChange={(e) => updateField("custPhone", e.target.value)}
                        required
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="custEmail">Email Address</label>
                      <input
                        id="custEmail"
                        name="custEmail"
                        type="email"
                        placeholder="you@company.com"
                        value={form.custEmail}
                        onChange={(e) => updateField("custEmail", e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="productType">
                        Select Product <span className="req">*</span>
                      </label>
                      <select
                        id="productType"
                        name="productType"
                        value={form.productType}
                        onChange={(e) => updateField("productType", e.target.value)}
                        required
                      >
                        <option value="LDPE Covers">LDPE Covers</option>
                        <option value="Custom Size LDPE">Custom Size LDPE</option>
                        <option value="LDPE Bags">LDPE Bags</option>
                        <option value="LDPE Sheet / Roll">LDPE Sheet / Roll</option>
                        <option value="Bulk Mixed Order">Bulk Mixed Order</option>
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="sizeSpec">Size (W × L in inches)</label>
                      <input
                        id="sizeSpec"
                        name="sizeSpec"
                        type="text"
                        placeholder="e.g., 10×14 or 12×4.5"
                        value={form.sizeSpec}
                        onChange={(e) => updateField("sizeSpec", e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="micronSpec">Thickness / Micron</label>
                      <input
                        id="micronSpec"
                        name="micronSpec"
                        type="text"
                        placeholder="e.g., 60 Micron / Custom"
                        value={form.micronSpec}
                        onChange={(e) => updateField("micronSpec", e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="qtySpec">Estimated Quantity</label>
                      <input
                        id="qtySpec"
                        name="qtySpec"
                        type="text"
                        placeholder="e.g., 100 kg or 5000 pcs"
                        value={form.qtySpec}
                        onChange={(e) => updateField("qtySpec", e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="citySpec">Delivery City</label>
                      <input
                        id="citySpec"
                        name="citySpec"
                        type="text"
                        placeholder="e.g., Coimbatore / Tiruppur / Chennai"
                        value={form.citySpec}
                        onChange={(e) => updateField("citySpec", e.target.value)}
                      />
                    </div>

                    <div className="field full">
                      <label htmlFor="custMessage">Additional Requirement / Notes</label>
                      <textarea
                        id="custMessage"
                        name="custMessage"
                        placeholder="Share packing details, sealing type, roll weight preference, or sample request..."
                        value={form.custMessage}
                        onChange={(e) => updateField("custMessage", e.target.value)}
                      />
                    </div>

                    <div className="field full">
                      <div className="wa-recipient-row">
                        <span style={{ fontWeight: 800, color: "#0b4a21" }}>
                          Send WhatsApp To:
                        </span>
                        <label>
                          <input
                            type="radio"
                            name="waTarget"
                            value={PRIMARY_WA}
                            checked={form.waTarget === PRIMARY_WA}
                            onChange={(e) => updateField("waTarget", e.target.value)}
                          />
                          +91 9095909742
                        </label>
                        <label>
                          <input
                            type="radio"
                            name="waTarget"
                            value={SECONDARY_WA}
                            checked={form.waTarget === SECONDARY_WA}
                            onChange={(e) => updateField("waTarget", e.target.value)}
                          />
                          +91 9095989595
                        </label>
                      </div>
                    </div>
                  </div>

                  {formError ? (
                    <div className="enquiry-error show" role="alert">
                      {formError}
                    </div>
                  ) : null}

                  <div className="form-actions">
                    <button
                      className="btn btn-orange"
                      type="button"
                      disabled={submitting}
                      style={{ flex: "1 1 100%" }}
                      onClick={() => saveAndLaunch("web")}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                        <polyline points="17 21 17 13 7 13 7 21" />
                        <polyline points="7 3 7 8 15 8" />
                      </svg>
                      {submitting ? "Saving Enquiry..." : "Save Enquiry"}
                    </button>
                    <button
                      className="btn btn-whatsapp"
                      type="submit"
                      disabled={submitting}
                    >
                      <WhatsAppIcon />
                      {submitting ? "Saving..." : "Send Enquiry on WhatsApp"}
                    </button>
                    <button
                      className="btn btn-dark"
                      type="button"
                      disabled={submitting}
                      onClick={() => saveAndLaunch("email")}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect width="20" height="16" x="2" y="4" rx="2" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                      {submitting ? "Saving..." : "Send via Email"}
                    </button>
                  </div>

                  {submitState ? (
                    <div
                      className={`enquiry-status show${
                        submitState.kind === "warn" ? " warning" : ""
                      }`}
                      role="status"
                    >
                      <strong>
                        {submitState.title}
                        {submitState.refId ? (
                          <span className="enquiry-ref-pill">{submitState.refId}</span>
                        ) : null}
                      </strong>
                      <span>{submitState.text}</span>
                      <div style={{ marginTop: "0.6rem" }}>
                        <button
                          className="btn btn-outline-dark btn-sm"
                          type="button"
                          onClick={() =>
                            copyText(lastSummary.replace(/\*/g, ""), "Enquiry summary copied!")
                          }
                        >
                          Copy Enquiry Summary
                        </button>
                      </div>
                    </div>
                  ) : null}
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <a className="brand" href="#home">
                <span className="brand-logo-box">
                  <img src="/assets/logo.jpeg" alt="VR Packtech Industries Logo" />
                </span>
                <span className="brand-text">
                  <span className="brand-name">VR PACKTECH</span>
                  <span className="brand-sub">Industries</span>
                </span>
              </a>
              <p>
                Precision manufacturer of LDPE Covers, Custom Size LDPE, LDPE Bags, and Heavy-Duty
                LDPE Sheet Rolls in Sulur, Coimbatore.
              </p>
              <span className="gst-pill">GSTIN: {GSTIN}</span>
            </div>

            <div className="footer-col">
              <h4>Quick Links</h4>
              <ul>
                <li>
                  <a href="#home">Home</a>
                </li>
                <li>
                  <a href="#products">Our Products</a>
                </li>
                <li>
                  <a href="#sizes">Size Guide</a>
                </li>
                <li>
                  <a href="#ads">Promo Ads</a>
                </li>
                <li>
                  <a href="#factory">Factory Videos</a>
                </li>
                <li>
                  <a href="#gallery">Photo Gallery</a>
                </li>
                <li>
                  <a href="#enquiry">Customer Enquiry</a>
                </li>
                <li>
                  <Link to="/admin">Admin Login</Link>
                </li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Our Products</h4>
              <ul>
                <li>
                  <a href="#products">LDPE Covers</a>
                </li>
                <li>
                  <a href="#products">Custom Size LDPE</a>
                </li>
                <li>
                  <a href="#products">LDPE Bags (3×4 – 16×20)</a>
                </li>
                <li>
                  <a href="#products">60 Micron LDPE Series</a>
                </li>
                <li>
                  <a href="#products">LDPE Sheet &amp; Rolls</a>
                </li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Reach Us</h4>
              <ul>
                <li>SF No 113/C2, Poorandam Palayam</li>
                <li>Sulur Taluk, Coimbatore - 641669</li>
                <li>
                  <a href="tel:+919095909742">+91 9095909742</a>
                </li>
                <li>
                  <a href="tel:+919095989595">+91 9095989595</a>
                </li>
                <li>
                  <a href={`mailto:${COMPANY_EMAIL}`}>{COMPANY_EMAIL}</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {CURRENT_YEAR} VR PACKTECH INDUSTRIES. All rights reserved.</span>
            <span>GSTIN: {GSTIN} • Coimbatore, Tamil Nadu</span>
          </div>
        </div>
      </footer>

      {/* Lightbox Modal */}
      <div
        className={`lightbox${currentLightboxItem ? " open" : ""}`}
        id="lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="Image Preview"
        onClick={(e) => {
          if (e.target === e.currentTarget) setLightboxIndex(null);
        }}
      >
        <button
          className="lightbox-btn lightbox-close"
          type="button"
          aria-label="Close"
          onClick={() => setLightboxIndex(null)}
        >
          ×
        </button>
        <button
          className="lightbox-btn lightbox-prev"
          type="button"
          aria-label="Previous"
          onClick={() =>
            setLightboxIndex((idx) =>
              idx === null ? null : (idx - 1 + visibleGallery.length) % visibleGallery.length
            )
          }
        >
          ‹
        </button>
        {currentLightboxItem ? (
          <div className="lightbox-inner">
            <img src={currentLightboxItem.image} alt={currentLightboxItem.alt} />
            <div className="lightbox-caption">{currentLightboxItem.caption}</div>
          </div>
        ) : null}
        <button
          className="lightbox-btn lightbox-next"
          type="button"
          aria-label="Next"
          onClick={() =>
            setLightboxIndex((idx) => (idx === null ? null : (idx + 1) % visibleGallery.length))
          }
        >
          ›
        </button>
      </div>

      {/* Floating WhatsApp Quick-Chat Widget */}
      <div className="wa-float-wrap">
        <div className={`wa-popup${waPopupOpen ? " open" : ""}`} aria-hidden={!waPopupOpen}>
          <div className="wa-popup-head">
            <div>
              <strong>VR Packtech Industries</strong>
              <small>Choose a WhatsApp number to chat</small>
            </div>
            <button
              className="wa-popup-close"
              type="button"
              aria-label="Close WhatsApp Menu"
              onClick={() => setWaPopupOpen(false)}
            >
              ×
            </button>
          </div>
          <div className="wa-popup-body">
            <a
              className="wa-agent"
              href={`https://wa.me/${PRIMARY_WA}?text=Hello%20VR%20Packtech%20Industries%2C%20I%20would%20like%20to%20enquire%20about%20LDPE%20products.`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="wa-agent-badge">VR1</span>
              <div>
                <strong>Sales Desk 1</strong>
                <span>+91 9095909742</span>
              </div>
            </a>
            <a
              className="wa-agent"
              href={`https://wa.me/${SECONDARY_WA}?text=Hello%20VR%20Packtech%20Industries%2C%20I%20would%20like%20to%20enquire%20about%20LDPE%20products.`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="wa-agent-badge">VR2</span>
              <div>
                <strong>Sales Desk 2</strong>
                <span>+91 9095989595</span>
              </div>
            </a>
            <a
              className="btn btn-orange btn-sm"
              href="#enquiry"
              onClick={() => setWaPopupOpen(false)}
            >
              Fill Full Enquiry Form
            </a>
          </div>
        </div>
        <button
          className="wa-fab"
          type="button"
          aria-label="Chat on WhatsApp"
          onClick={() => setWaPopupOpen((prev) => !prev)}
        >
          <WhatsAppIcon />
        </button>
      </div>

      {/* Toast */}
      <div className={`toast${toastMsg ? " show" : ""}`} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </>
  );
}
