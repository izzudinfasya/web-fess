import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiMessageCircle,
  FiShoppingBag,
} from "react-icons/fi";

import Footer from "../components/Footer";
import PageTransition from "../components/PageTransition";
import { showToast } from "../components/toast";
import ThemeToggle from "../components/ThemeToggle";
import AnnouncementMarquee from "../components/AnnouncementMarquee";
import FAQAccordion from "../components/FAQAccordion";

import { fetchExReviewData } from "../data/exReviewSupabase";

import "./ExReviewDetail.css";

const ExReviewDetail = ({ theme, onToggleTheme }) => {
  const { slug } = useParams();

  // =========================================
  // SUPABASE DATA
  // =========================================

  const [drops, setDrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // =========================================
  // UI STATES
  // =========================================

  const [imageState, setImageState] = useState({
    slug: null,
    index: 0,
  });

  const [lightboxState, setLightboxState] = useState({
    slug: null,
    open: false,
  });

  const activeImage = imageState.slug === slug ? imageState.index : 0;

  const isImageOpen = lightboxState.slug === slug && lightboxState.open;

  // =========================================
  // FETCH PRODUCT DATA
  // =========================================

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      try {
        setLoading(true);
        setLoadError(false);

        const result = await fetchExReviewData();

        if (cancelled) return;

        setDrops(result.drops || []);
      } catch (error) {
        console.error("Failed to load Ex-Review product:", error);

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
  // FIND PRODUCT BY SLUG
  // =========================================

  const product = drops
    .flatMap((drop) => drop.items || [])
    .find((item) => item.slug === slug);

  // =========================================
  // PRODUCT IMAGES
  // =========================================

  const images = product
    ? product.images?.length
      ? product.images
      : product.image
        ? [product.image]
        : []
    : [];

  const safeActiveImage =
    images.length > 0 ? Math.min(activeImage, images.length - 1) : 0;

  const isSold = product?.status === "SOLD OUT";
  const isBooked = product?.status === "BOOKED";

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
  }, [slug]);

  // =========================================
  // DOCUMENT TITLE
  // =========================================

  useEffect(() => {
    if (loading) return;

    document.title = product
      ? `${product.brand} ${product.name} — Ex-Review`
      : "Ex-Review";

    return () => {
      document.title = "fesnotyours";
    };
  }, [loading, product]);

  // =========================================
  // IMAGE NAVIGATION
  // =========================================

  const setImageIndex = (index) => {
    setImageState({
      slug,
      index,
    });
  };

  const nextImage = () => {
    if (images.length < 2) return;

    setImageIndex(
      safeActiveImage === images.length - 1 ? 0 : safeActiveImage + 1,
    );
  };

  const prevImage = () => {
    if (images.length < 2) return;

    setImageIndex(
      safeActiveImage === 0 ? images.length - 1 : safeActiveImage - 1,
    );
  };

  // =========================================
  // LIGHTBOX
  // =========================================

  const openImage = () => {
    setLightboxState({
      slug,
      open: true,
    });
  };

  const closeImage = () => {
    setLightboxState({
      slug,
      open: false,
    });
  };

  // =========================================
  // TOAST
  // =========================================

  const handleBookedClick = (event) => {
    if (!isBooked) return;

    event.preventDefault();

    showToast({
      title: "Already Booked",
      message: "This item has already been booked by someone else.",
    });
  };

  const handleShopeeClick = (event) => {
    if (isBooked) {
      handleBookedClick(event);
      return;
    }

    const isShopeeAvailable =
      product.shopee && !product.shopee.includes("your-link");

    if (!isShopeeAvailable) {
      event.preventDefault();

      showToast({
        title: "Shopee by Request",
        message:
          "Checkout via Shopee is available upon request.</br>Please contact us via WhatsApp.",
      });
    }
  };

  // =========================================
  // SWIPE HANDLER
  // =========================================

  const handleTouchStart = (event) => {
    event.currentTarget.dataset.touchStartX = event.touches[0].clientX;

    event.currentTarget.dataset.touchStartY = event.touches[0].clientY;
  };

  const handleTouchEnd = (event, shouldOpen = false) => {
    const startX = Number(event.currentTarget.dataset.touchStartX);
    const startY = Number(event.currentTarget.dataset.touchStartY);

    if (!startX && !startY) return;

    const endX = event.changedTouches[0].clientX;
    const endY = event.changedTouches[0].clientY;

    const diffX = endX - startX;
    const diffY = endY - startY;

    const minSwipeDistance = 50;

    if (
      Math.abs(diffX) > minSwipeDistance &&
      Math.abs(diffX) > Math.abs(diffY)
    ) {
      if (diffX < 0) {
        nextImage();
      } else {
        prevImage();
      }

      return;
    }

    if (shouldOpen && Math.abs(diffX) < 10 && Math.abs(diffY) < 10) {
      openImage();
    }
  };

  // =========================================
  // LOADING STATE
  // =========================================

  if (loading) {
    return (
      <>
        <PageTransition theme={theme} />

        <AnnouncementMarquee />

        <main className="ex-detail">
          <div className="ex-detail__container">
            <nav className="ex-detail__nav">
              <Link to="/ex-review" className="ex-detail__back">
                <FiArrowLeft />
                <span>BACK</span>
              </Link>

              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            </nav>

            <div className="ex-detail__loading">
              <div className="ex-detail__loading-spinner" />
              <span>LOADING PRODUCT</span>
            </div>

            <Footer />
          </div>
        </main>
      </>
    );
  }

  // =========================================
  // ERROR STATE
  // =========================================

  if (loadError) {
    return (
      <>
        <PageTransition theme={theme} />

        <AnnouncementMarquee />

        <main className="ex-detail">
          <div className="ex-detail__container">
            <nav className="ex-detail__nav">
              <Link to="/ex-review" className="ex-detail__back">
                <FiArrowLeft />
                <span>BACK</span>
              </Link>

              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            </nav>

            <div className="ex-detail__not-found">
              <span>ERROR</span>
              <h1>UNABLE TO LOAD DATA</h1>
              <p>Please check your connection and try again.</p>

              <button
                type="button"
                className="ex-detail__return"
                onClick={() => window.location.reload()}
              >
                TRY AGAIN
                <FiArrowUpRight />
              </button>
            </div>

            <Footer />
          </div>
        </main>
      </>
    );
  }

  // =========================================
  // NOT FOUND
  // =========================================

  if (!product) {
    return (
      <>
        <PageTransition theme={theme} />

        <AnnouncementMarquee />

        <main className="ex-detail">
          <div className="ex-detail__container">
            <nav className="ex-detail__nav">
              <Link to="/ex-review" className="ex-detail__back">
                <FiArrowLeft />
                <span>BACK</span>
              </Link>

              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            </nav>

            <div className="ex-detail__not-found">
              <span>404</span>
              <h1>ITEM NOT FOUND</h1>
              <p>This item may have been removed from the collection.</p>

              <Link to="/ex-review" className="ex-detail__return">
                VIEW COLLECTION
                <FiArrowUpRight />
              </Link>
            </div>

            <Footer />
          </div>
        </main>
      </>
    );
  }

  // =========================================
  // RENDER
  // =========================================

  return (
    <>
      <PageTransition theme={theme} />

      <AnnouncementMarquee />

      <main className="ex-detail">
        <div className="ex-detail__noise" />

        <div className="ex-detail__container">
          {/* HEADER */}

          <nav className="ex-detail__nav">
            <Link to="/ex-review" className="ex-detail__back">
              <FiArrowLeft />
              <span>BACK</span>
            </Link>

            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </nav>

          {/* PRODUCT */}

          <section className="ex-detail__product">
            {/* IMAGE SIDE */}

            <div className="ex-detail__visual">
              <div
                className="ex-detail__image"
                onClick={(event) => {
                  if (event.target.closest("button")) return;
                  openImage();
                }}
                onTouchStart={handleTouchStart}
                onTouchEnd={(event) => handleTouchEnd(event, true)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openImage();
                  }
                }}
              >
                {images.length > 0 ? (
                  <img
                    src={images[safeActiveImage]}
                    alt={`${product.brand} ${product.name}`}
                  />
                ) : (
                  <div className="ex-detail__image-placeholder">
                    <span>IMAGE NOT AVAILABLE</span>
                  </div>
                )}

                <div className="ex-detail__image-number">
                  {String(safeActiveImage + 1).padStart(2, "0")} /{" "}
                  {String(images.length).padStart(2, "0")}
                </div>

                {isSold && (
                  <div className="ex-detail__sold">
                    <span>SOLD OUT</span>
                  </div>
                )}

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="ex-detail__arrow ex-detail__arrow--prev"
                      onClick={(event) => {
                        event.stopPropagation();
                        prevImage();
                      }}
                      aria-label="Previous image"
                    >
                      <FiChevronLeft />
                    </button>

                    <button
                      type="button"
                      className="ex-detail__arrow ex-detail__arrow--next"
                      onClick={(event) => {
                        event.stopPropagation();
                        nextImage();
                      }}
                      aria-label="Next image"
                    >
                      <FiChevronRight />
                    </button>
                  </>
                )}
              </div>

              {/* THUMBNAILS */}

              {images.length > 1 && (
                <div className="ex-detail__thumbs">
                  {images.map((image, index) => (
                    <button
                      type="button"
                      key={`${image}-${index}`}
                      className={`ex-detail__thumb ${
                        safeActiveImage === index
                          ? "ex-detail__thumb--active"
                          : ""
                      }`}
                      onClick={() => setImageIndex(index)}
                    >
                      <img
                        src={image}
                        alt={`${product.name} view ${index + 1}`}
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* LIGHTBOX */}

              {isImageOpen && images.length > 0 && (
                <div
                  className="ex-detail__lightbox"
                  onClick={closeImage}
                  onTouchStart={handleTouchStart}
                  onTouchEnd={(event) => handleTouchEnd(event, false)}
                  role="dialog"
                  aria-modal="true"
                  aria-label={`${product.brand} ${product.name} image viewer`}
                >
                  <button
                    type="button"
                    className="ex-detail__lightbox-close"
                    onClick={closeImage}
                    aria-label="Close image"
                  >
                    ×
                  </button>

                  {images.length > 1 && (
                    <button
                      type="button"
                      className="ex-detail__lightbox-arrow ex-detail__lightbox-arrow--prev"
                      onClick={(event) => {
                        event.stopPropagation();
                        prevImage();
                      }}
                      aria-label="Previous image"
                    >
                      <FiChevronLeft />
                    </button>
                  )}

                  <img
                    src={images[safeActiveImage]}
                    alt={`${product.brand} ${product.name}`}
                    className="ex-detail__lightbox-image"
                    onClick={(event) => event.stopPropagation()}
                  />

                  {images.length > 1 && (
                    <button
                      type="button"
                      className="ex-detail__lightbox-arrow ex-detail__lightbox-arrow--next"
                      onClick={(event) => {
                        event.stopPropagation();
                        nextImage();
                      }}
                      aria-label="Next image"
                    >
                      <FiChevronRight />
                    </button>
                  )}

                  <div className="ex-detail__lightbox-count">
                    {String(safeActiveImage + 1).padStart(2, "0")} /{" "}
                    {String(images.length).padStart(2, "0")}
                  </div>
                </div>
              )}
            </div>

            {/* INFO SIDE */}

            <div className="ex-detail__info">
              <div className="ex-detail__heading">
                <div className="ex-detail__eyebrow">
                  <span>{product.type}</span>

                  <span className="ex-detail__dot" />

                  <span>{product.category}</span>
                </div>

                <span className="ex-detail__id">
                  ITEM / {product.displayId || product.itemCode || product.id}
                </span>
              </div>

              <div className="ex-detail__title">
                <span>{product.brand}</span>
                <h1>{product.name}</h1>
              </div>

              <div className="ex-detail__price">
                <span>PRE-LOVED PRICE</span>
                <strong>{product.price}</strong>
              </div>

              {/* META */}

              <div className="ex-detail__meta">
                <div>
                  <span>CONDITION</span>
                  <strong>{product.condition || "-"}</strong>
                </div>

                <div>
                  <span>USED FOR</span>
                  <strong>{product.usedFor || "-"}</strong>
                </div>

                <div>
                  <span>INCLUDED</span>
                  <strong>{product.included || "-"}</strong>
                </div>

                <div>
                  <span>AVAILABILITY</span>
                  <strong
                    className={isSold ? "is-sold" : isBooked ? "is-booked" : ""}
                  >
                    {isSold ? "SOLD OUT" : isBooked ? "BOOKED" : "AVAILABLE"}
                  </strong>
                </div>
              </div>

              {/* DESCRIPTION */}

              <div className="ex-detail__description">
                <span className="ex-detail__label">NOTES</span>

                <p>
                  Sebelum dijual, barangnya udah aku cek dan tes lagi. Untuk
                  kondisi, bisa langsung lihat dari foto yang ada yaa.
                </p>
              </div>

              {/* REVIEW */}

              {product.reviewUrl && (
                <a
                  href={product.reviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="ex-detail__review-btn"
                >
                  <span>WATCH REVIEW</span>
                  <FiArrowUpRight />
                </a>
              )}

              {/* CTA */}

              {!isSold ? (
                <div className="ex-detail__actions">
                  <a
                    href={isBooked ? undefined : product.whatsapp}
                    target={isBooked ? undefined : "_blank"}
                    rel={isBooked ? undefined : "noreferrer"}
                    onClick={handleBookedClick}
                    className="ex-detail__action ex-detail__action--checkout"
                  >
                    <FiMessageCircle />

                    <span className="ex-detail__action-content">
                      <strong>DIRECT BUY</strong>
                      <small>SHIPPING INCLUDED</small>
                    </span>
                  </a>

                  <a
                    href={
                      isBooked ||
                      !product.shopee ||
                      product.shopee.includes("your-link")
                        ? undefined
                        : product.shopee
                    }
                    target="_blank"
                    rel="noreferrer"
                    onClick={handleShopeeClick}
                    className="ex-detail__action ex-detail__action--shopee"
                  >
                    <FiShoppingBag />

                    <span className="ex-detail__action-content">
                      <strong>BUY VIA SHOPEE</strong>

                      {product.shopeePrice && (
                        <small>{product.shopeePrice}</small>
                      )}
                    </span>
                  </a>
                </div>
              ) : (
                <div className="ex-detail__sold-button">SOLD OUT</div>
              )}
            </div>
          </section>

          <FAQAccordion />

          <Footer />
        </div>
      </main>
    </>
  );
};

export default ExReviewDetail;
