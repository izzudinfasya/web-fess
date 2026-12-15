import { useEffect, useRef, useState } from "react";
import AOS from "aos";
import "aos/dist/aos.css";

import {
  FiArrowLeft,
  FiArrowUpRight,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiX,
  FiMaximize2,
} from "react-icons/fi";

import { Link } from "react-router-dom";

import Footer from "../components/Footer";
import PageTransition from "../components/PageTransition";
import AnnouncementMarquee from "../components/AnnouncementMarquee";
import FAQAccordion from "../components/FAQAccordion";

import { fetchExReviewData } from "../data/exReviewSupabase";

import "./ExReview.css";

// =========================================
// COUNTDOWN HELPER
// =========================================

function getCountdown(targetDate, currentTime) {
  if (!targetDate) return null;

  const target = new Date(targetDate).getTime();

  if (!Number.isFinite(target)) return null;

  const distance = target - currentTime;

  if (distance <= 0) {
    return {
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
    };
  }

  return {
    days: String(Math.floor(distance / (1000 * 60 * 60 * 24))).padStart(2, "0"),

    hours: String(Math.floor((distance / (1000 * 60 * 60)) % 24)).padStart(
      2,
      "0",
    ),

    minutes: String(Math.floor((distance / (1000 * 60)) % 60)).padStart(2, "0"),

    seconds: String(Math.floor((distance / 1000) % 60)).padStart(2, "0"),
  };
}

// =========================================
// PRICE FORMATTER
// =========================================

function formatRupiah(value) {
  const numbers = String(value ?? "").replace(/\D/g, "");

  if (!numbers) return "";

  return `Rp${Number(numbers).toLocaleString("id-ID")}`;
}

const ExReview = ({ theme }) => {
  const [showTransition, setShowTransition] = useState(true);
  const [transitionDone, setTransitionDone] = useState(false);

  // SUPABASE DATA
  const [drops, setDrops] = useState([]);
  const [availableTestimonials, setAvailableTestimonials] = useState([]);
  const [nextDropDate, setNextDropDate] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // UI STATES
  const [activeTestimonial, setActiveTestimonial] = useState(null);
  const [showSoldItems, setShowSoldItems] = useState(false);

  // COUNTDOWN
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  const testimonialTrackRef = useRef(null);

  // =========================================
  // CAMPAIGN LOCK
  // =========================================

  const campaignTimestamp = nextDropDate
    ? new Date(nextDropDate).getTime()
    : null;

  const hasValidCampaignDate =
    campaignTimestamp !== null && Number.isFinite(campaignTimestamp);

  const isCampaignLocked =
    hasValidCampaignDate && currentTime < campaignTimestamp;

  const countdown = getCountdown(nextDropDate, currentTime);

  // =========================================
  // PRODUCT DATA
  // =========================================

  // Jangan tampilkan produk apa pun sebelum campaign dimulai.
  const canShowProducts = !isCampaignLocked;

  const currentDrops = canShowProducts
    ? drops
        .map((drop) => ({
          ...drop,
          items: (drop.items || []).filter(
            (item) => item.status === "AVAILABLE" || item.status === "BOOKED",
          ),
        }))
        .filter((drop) => drop.items.length > 0)
    : [];

  const soldItems = canShowProducts
    ? drops.flatMap((drop) =>
        (drop.items || [])
          .filter((item) => item.status === "SOLD OUT")
          .map((item) => ({
            ...item,
            dropId: drop.id,
            dropTitle: drop.title,
          })),
      )
    : [];

  const allSoldOut =
    canShowProducts && currentDrops.length === 0 && soldItems.length > 0;

  const activeIndex = availableTestimonials.findIndex(
    (testimonial) => testimonial.id === activeTestimonial,
  );

  const activeImage =
    activeIndex >= 0 ? availableTestimonials[activeIndex] : null;

  // =========================================
  // FETCH ALL SUPABASE DATA
  // =========================================

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      try {
        setLoading(true);
        setLoadError(false);

        const result = await fetchExReviewData();

        if (cancelled) return;

        // DROPS AND PRODUCTS
        setDrops(result.drops || []);

        // TESTIMONIALS
        const testimonials = (result.testimonials || []).filter(
          (item) => item.productImage || item.chatImage || item.quote,
        );

        setAvailableTestimonials(testimonials);

        // NEXT DROP SCHEDULE
        setNextDropDate(result.settings?.next_drop_at || null);
      } catch (error) {
        console.error("Failed to load Ex-Review data:", error);

        if (!cancelled) {
          setLoadError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  // =========================================
  // NEXT DROP COUNTDOWN
  // =========================================

  useEffect(() => {
    if (!nextDropDate) return;

    const targetDate = new Date(nextDropDate).getTime();

    if (!Number.isFinite(targetDate)) return;
    if (targetDate <= Date.now()) return;

    const timer = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [nextDropDate]);

  // =========================================
  // TESTIMONIAL SLIDER
  // =========================================

  const scrollTestimonials = (direction) => {
    const track = testimonialTrackRef.current;

    if (!track) return;

    const firstItem = track.querySelector(".ex-review__testimonial");

    if (!firstItem) return;

    const itemWidth = firstItem.getBoundingClientRect().width;

    const styles = window.getComputedStyle(track);

    const gap = parseFloat(styles.columnGap || styles.gap) || 0;

    track.scrollBy({
      left: direction * (itemWidth + gap),
      behavior: "smooth",
    });
  };

  // =========================================
  // TESTIMONIAL LIGHTBOX
  // =========================================

  const closeTestimonialLightbox = () => {
    setActiveTestimonial(null);
  };

  const showPreviousTestimonial = () => {
    if (availableTestimonials.length < 2 || activeIndex < 0) {
      return;
    }

    const previousIndex =
      (activeIndex - 1 + availableTestimonials.length) %
      availableTestimonials.length;

    setActiveTestimonial(availableTestimonials[previousIndex].id);
  };

  const showNextTestimonial = () => {
    if (availableTestimonials.length < 2 || activeIndex < 0) {
      return;
    }

    const nextIndex = (activeIndex + 1) % availableTestimonials.length;

    setActiveTestimonial(availableTestimonials[nextIndex].id);
  };

  // =========================================
  // SCROLL RESTORATION
  // =========================================

  useEffect(() => {
    const previousRestoration = window.history.scrollRestoration;

    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, []);

  // =========================================
  // DOCUMENT TITLE
  // =========================================

  useEffect(() => {
    document.title = "Ex-Review — Pre-Loved Gear";

    return () => {
      document.title = "fesnotyours";
    };
  }, []);

  // =========================================
  // AOS INITIALIZATION
  // =========================================

  useEffect(() => {
    if (!transitionDone) return;

    AOS.init({
      duration: 350,
      easing: "ease-out",
      once: true,
      offset: 0,
    });

    AOS.refreshHard();
  }, [transitionDone]);

  // =========================================
  // LIGHTBOX KEYBOARD NAVIGATION
  // =========================================

  useEffect(() => {
    if (activeTestimonial === null || !activeImage) return;

    const previousOverflow = document.body.style.overflow;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeTestimonialLightbox();
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showPreviousTestimonial();
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        showNextTestimonial();
      }
    };

    document.body.style.overflow = "hidden";

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;

      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeTestimonial, activeIndex, availableTestimonials.length]);

  // =========================================
  // PRODUCT CARD
  // =========================================

  const renderProductCard = (item) => {
    const isAvailable = item.status === "AVAILABLE";
    const isBooked = item.status === "BOOKED";
    const isSold = item.status === "SOLD OUT";

    const productImage = item.images?.[0];

    return (
      <article
        key={item.id}
        className={`shop-card ${isSold ? "shop-card--sold" : ""}`}
      >
        <div className="shop-card__image">
          {productImage ? (
            <img
              src={productImage}
              alt={`${item.brand} ${item.name}`}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="shop-card__image-placeholder">
              <span>IMAGE NOT AVAILABLE</span>
            </div>
          )}

          {isSold && (
            <div className="shop-card__sold-overlay">
              <span>SOLD OUT</span>
            </div>
          )}

          {isAvailable && (
            <span className="shop-card__status">
              <FiCheck />
              AVAILABLE
            </span>
          )}

          {isBooked && (
            <div className="shop-card__booked-overlay">
              <span>BOOKED</span>
            </div>
          )}

          <span className="shop-card__number">
            {item.displayId || item.itemCode || item.id}
          </span>
        </div>

        <div className="shop-card__content">
          <div className="shop-card__top">
            <span className="shop-card__brand">{item.brand}</span>

            <span className="shop-card__type">{item.type}</span>
          </div>

          <h3>{item.name}</h3>

          <div className="shop-card__footer">
            <div className="shop-card__price">
              <span>PRICE</span>
              <strong>{formatRupiah(item.price)}</strong>
            </div>

            {!isSold ? (
              <Link to={`/ex-review/${item.slug}`} className="shop-card__cta">
                CHECK DETAIL
                <FiArrowUpRight />
              </Link>
            ) : (
              <span className="shop-card__cta shop-card__cta--sold">
                SOLD OUT
              </span>
            )}
          </div>
        </div>
      </article>
    );
  };

  // =========================================
  // RENDER
  // =========================================

  return (
    <>
      {/* PAGE TRANSITION */}
      {showTransition && (
        <PageTransition
          theme={theme}
          standalone
          onComplete={() => {
            setShowTransition(false);
            setTransitionDone(true);
          }}
        />
      )}

      <AnnouncementMarquee />

      <main className="ex-review">
        <div className="ex-review__noise" />

        <div className="ex-review__container">
          {/* TOP BAR */}
          <nav className="ex-review__nav">
            <a href="/" className="ex-review__back">
              <FiArrowLeft />
              <span>BACK</span>
            </a>

            <span className="ex-review__nav-label">PRE-LOVED / 2026</span>
          </nav>

          {/* MAIN DATA LOADING */}
          {loading ? (
            <div className="ex-review__data-loading">
              <div className="ex-review__data-spinner" />
              <span>LOADING EX-REVIEW</span>
            </div>
          ) : loadError ? (
            <div className="ex-review__data-error">
              <span>UNABLE TO LOAD DATA.</span>

              <button type="button" onClick={() => window.location.reload()}>
                TRY AGAIN
                <FiArrowUpRight />
              </button>
            </div>
          ) : (
            <>
              {/* UPCOMING DROP / CAMPAIGN LOCK */}
              {isCampaignLocked && (
                <section className="ex-review__empty">
                  <span className="ex-review__eyebrow">
                    PRE-LOVED / UPCOMING
                  </span>

                  <h2>
                    NEXT DROP
                    <br />
                    COMING SOON<span>.</span>
                  </h2>

                  <p>
                    The next pre-loved collection is almost here. Stay tuned and
                    get ready to find your next gear.
                  </p>

                  <div className="ex-review__next-drop">
                    <div className="ex-review__next-drop-copy">
                      <span className="ex-review__next-drop-label">
                        NEXT PRE-LOVED DROP
                      </span>

                      <strong className="ex-review__next-drop-title">
                        COMING SOON<span>.</span>
                      </strong>
                    </div>

                    <div
                      className="ex-review__next-drop-countdown"
                      aria-label="Next drop countdown"
                    >
                      {[
                        {
                          label: "DAYS",
                          value: countdown?.days ?? "--",
                        },
                        {
                          label: "HOURS",
                          value: countdown?.hours ?? "--",
                        },
                        {
                          label: "MINS",
                          value: countdown?.minutes ?? "--",
                        },
                        {
                          label: "SECS",
                          value: countdown?.seconds ?? "--",
                        },
                      ].map((unit) => (
                        <div
                          className="ex-review__next-drop-unit"
                          key={unit.label}
                        >
                          <strong>{unit.value}</strong>
                          <span>{unit.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <a
                    href="https://wa.me/6285179583850"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ex-review__shop-count ex-review__ask-admin"
                  >
                    CONTACT ADMIN
                    <FiArrowUpRight />
                  </a>
                </section>
              )}

              {/* ALL SOLD OUT NOTICE */}
              {!isCampaignLocked && allSoldOut && (
                <section className="ex-review__empty">
                  <span className="ex-review__eyebrow">PRE-LOVED / CLOSED</span>

                  <h2>
                    ALL ITEMS
                    <br />
                    SOLD OUT<span>.</span>
                  </h2>

                  <p>
                    Everything from this drop has found a new home. Thank you
                    for the support, and stay tuned for the next drop.
                  </p>

                  <div className="ex-review__next-drop">
                    <div className="ex-review__next-drop-copy">
                      <span className="ex-review__next-drop-label">
                        NEXT PRE-LOVED DROP
                      </span>

                      <strong className="ex-review__next-drop-title">
                        COMING SOON<span>.</span>
                      </strong>
                    </div>

                    <div
                      className="ex-review__next-drop-countdown"
                      aria-label="Next drop countdown"
                    >
                      {[
                        {
                          label: "DAYS",
                          value: countdown?.days ?? "--",
                        },
                        {
                          label: "HOURS",
                          value: countdown?.hours ?? "--",
                        },
                        {
                          label: "MINS",
                          value: countdown?.minutes ?? "--",
                        },
                        {
                          label: "SECS",
                          value: countdown?.seconds ?? "--",
                        },
                      ].map((unit) => (
                        <div
                          className="ex-review__next-drop-unit"
                          key={unit.label}
                        >
                          <strong>{unit.value}</strong>
                          <span>{unit.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <a
                    href="https://wa.me/6285179583850"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ex-review__shop-count ex-review__ask-admin"
                  >
                    CONTACT ADMIN
                    <FiArrowUpRight />
                  </a>
                </section>
              )}

              {/* AVAILABLE & BOOKED ITEMS */}
              {currentDrops.map((drop) => (
                <section className="ex-review__shop" key={drop.id}>
                  <div className="ex-review__shop-header">
                    <div>
                      <span className="ex-review__eyebrow">
                        CURRENT RELEASE
                      </span>

                      <h2>{drop.title}</h2>
                    </div>

                    <a
                      href="https://wa.me/6285179583850"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ex-review__shop-count ex-review__ask-admin"
                    >
                      CHAT ADMIN
                      <FiArrowUpRight />
                    </a>
                  </div>

                  <div className="ex-review__grid">
                    {drop.items.map((item) => renderProductCard(item))}
                  </div>
                </section>
              ))}

              {/* SOLD ITEMS */}
              {soldItems.length > 0 && (
                <section className="ex-review__sold">
                  <button
                    type="button"
                    className="ex-review__sold-toggle"
                    onClick={() => setShowSoldItems((prev) => !prev)}
                    aria-expanded={showSoldItems}
                  >
                    <span>
                      {showSoldItems ? "HIDE SOLD ITEMS" : "VIEW SOLD ITEMS"}
                    </span>

                    <span className="ex-review__sold-count">
                      {String(soldItems.length).padStart(2, "0")} ITEMS
                    </span>

                    {showSoldItems ? <FiX /> : <FiArrowUpRight />}
                  </button>

                  {showSoldItems && (
                    <div className="ex-review__sold-content">
                      <div className="ex-review__sold-heading">
                        <span className="ex-review__eyebrow">
                          NO LONGER AVAILABLE
                        </span>

                        <h2>
                          SOLD ITEMS<span>.</span>
                        </h2>
                      </div>

                      <div className="ex-review__grid">
                        {soldItems.map((item) => renderProductCard(item))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* TESTIMONIALS */}
              <section className="ex-review__testimonials">
                <div className="ex-review__section-top">
                  <div>
                    <span className="ex-review__eyebrow">BUYER FEEDBACK</span>

                    <h2>
                      REAL REVIEWS<span>.</span>
                    </h2>
                  </div>

                  <span className="ex-review__testimonial-count">
                    {`${String(availableTestimonials.length).padStart(
                      2,
                      "0",
                    )} REVIEWS`}
                  </span>
                </div>

                {availableTestimonials.length === 0 ? (
                  <div className="ex-review__testimonial-empty">
                    <span>NO REVIEWS AVAILABLE YET.</span>
                  </div>
                ) : (
                  <div className="ex-review__slider-wrapper">
                    <div
                      className="ex-review__testimonial-slider"
                      ref={testimonialTrackRef}
                    >
                      <div className="ex-review__testimonial-track">
                        {availableTestimonials.map((testimonial) => (
                          <button
                            type="button"
                            className="ex-review__testimonial is-clickable"
                            key={testimonial.id}
                            onClick={() => setActiveTestimonial(testimonial.id)}
                            aria-label={`View buyer review ${testimonial.id}`}
                          >
                            <div className="ex-review__review-media">
                              {testimonial.productImage ? (
                                <img
                                  src={testimonial.productImage}
                                  alt={
                                    testimonial.alt ||
                                    testimonial.productName ||
                                    "Product received by buyer"
                                  }
                                  className="ex-review__testimonial-image"
                                  loading="lazy"
                                  decoding="async"
                                />
                              ) : (
                                <div className="ex-review__review-no-image">
                                  <span>PRODUCT PHOTO</span>
                                  <span>NOT AVAILABLE</span>
                                </div>
                              )}

                              <span className="ex-review__review-label">
                                PRODUCT RECEIVED
                              </span>

                              <span
                                className="ex-review__testimonial-zoom"
                                aria-hidden="true"
                              >
                                <FiMaximize2 />
                              </span>
                            </div>

                            <div className="ex-review__review-info">
                              <div className="ex-review__review-meta">
                                <span>
                                  / {String(testimonial.id).padStart(2, "0")}
                                </span>

                                <span>BUYER REVIEW</span>
                              </div>

                              {testimonial.productName && (
                                <h3>{testimonial.productName}</h3>
                              )}

                              {testimonial.quote && <p>{testimonial.quote}</p>}

                              <span className="ex-review__review-open">
                                VIEW FULL REVIEW
                                <FiArrowUpRight />
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* SLIDER CONTROLS */}
                    <div className="ex-review__slider-controls">
                      <span className="ex-review__slider-hint">
                        DRAG TO EXPLORE
                      </span>

                      <div className="ex-review__slider-arrows">
                        <button
                          type="button"
                          className="ex-review__slider-arrow"
                          onClick={() => scrollTestimonials(-1)}
                          aria-label="Scroll to previous reviews"
                        >
                          <FiChevronLeft />
                        </button>

                        <button
                          type="button"
                          className="ex-review__slider-arrow"
                          onClick={() => scrollTestimonials(1)}
                          aria-label="Scroll to next reviews"
                        >
                          <FiChevronRight />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {/* FAQ */}
          <FAQAccordion />

          {/* FOOTER */}
          <Footer />
        </div>
      </main>

      {/* TESTIMONIAL LIGHTBOX */}
      {activeImage && (
        <div
          className="ex-review__lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Buyer review details"
          onClick={closeTestimonialLightbox}
        >
          <button
            type="button"
            className="ex-review__lightbox-close"
            onClick={closeTestimonialLightbox}
            aria-label="Close review"
          >
            <FiX />
          </button>

          {/* PREVIOUS / NEXT BUYER */}
          {availableTestimonials.length > 1 && (
            <>
              <button
                type="button"
                className="ex-review__lightbox-arrow ex-review__lightbox-prev"
                onClick={(event) => {
                  event.stopPropagation();
                  showPreviousTestimonial();
                }}
                aria-label="Previous buyer review"
              >
                <FiChevronLeft />
              </button>

              <button
                type="button"
                className="ex-review__lightbox-arrow ex-review__lightbox-next"
                onClick={(event) => {
                  event.stopPropagation();
                  showNextTestimonial();
                }}
                aria-label="Next buyer review"
              >
                <FiChevronRight />
              </button>
            </>
          )}

          <div
            className="ex-review__lightbox-content ex-review__review-detail"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ex-review__review-detail-header">
              <span className="ex-review__eyebrow">
                BUYER REVIEW / {String(activeImage.id).padStart(2, "0")}
              </span>

              <h2>
                {activeImage.productName || "BUYER FEEDBACK"}
                <span>.</span>
              </h2>

              {activeImage.quote && <p>{activeImage.quote}</p>}
            </div>

            {/* PRODUCT PHOTO + WHATSAPP SCREENSHOT */}
            <div className="ex-review__detail-gallery">
              {activeImage.productImage && (
                <figure className="ex-review__detail-item">
                  <figcaption>01 / PRODUCT RECEIVED</figcaption>

                  <img
                    src={activeImage.productImage}
                    alt={
                      activeImage.alt ||
                      activeImage.productName ||
                      "Product received by buyer"
                    }
                    className="ex-review__lightbox-image"
                    decoding="async"
                  />
                </figure>
              )}

              {activeImage.chatImage && (
                <figure className="ex-review__detail-item">
                  <figcaption>02 / WHATSAPP FEEDBACK</figcaption>

                  <img
                    src={activeImage.chatImage}
                    alt={`WhatsApp feedback for buyer review ${activeImage.id}`}
                    className="ex-review__lightbox-image"
                    decoding="async"
                  />
                </figure>
              )}
            </div>

            <span className="ex-review__lightbox-counter">
              {String(activeIndex + 1).padStart(2, "0")}
              {" / "}
              {String(availableTestimonials.length).padStart(2, "0")}
              {" BUYERS"}
            </span>
          </div>
        </div>
      )}
    </>
  );
};

export default ExReview;
