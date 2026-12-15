import { useEffect, useRef, useState } from "react";
import logo from "../assets/logo.png";
import logoBlack from "../assets/logo-black.png";
import "./PageTransition.css";

const PageTransition = ({
  theme,
  isLeaving,
  onIntroComplete,
  onComplete,
  standalone = false,
}) => {
  const [introLeaving, setIntroLeaving] = useState(false);
  const [introDone, setIntroDone] = useState(false);

  const introCallback = useRef(onIntroComplete);
  const completeCallback = useRef(onComplete);

  const currentLogo = theme === "light" ? logoBlack : logo;

  useEffect(() => {
    introCallback.current = onIntroComplete;
    completeCallback.current = onComplete;
  }, [onIntroComplete, onComplete]);

  // Intro transition
  useEffect(() => {
    const leaveTimer = setTimeout(() => {
      setIntroLeaving(true);
    }, 1200);

    const completeTimer = setTimeout(() => {
      setIntroDone(true);

      if (standalone) {
        completeCallback.current?.();
      } else {
        introCallback.current?.();
      }
    }, 1700);

    return () => {
      clearTimeout(leaveTimer);
      clearTimeout(completeTimer);
    };
  }, [standalone]);

  // Exit transition
  useEffect(() => {
    if (standalone || !isLeaving) return;

    const completeTimer = setTimeout(() => {
      completeCallback.current?.();
    }, 500);

    return () => clearTimeout(completeTimer);
  }, [isLeaving, standalone]);

  if (introDone && !isLeaving) {
    return null;
  }

  return (
    <div
      className={`page-transition ${
        introLeaving ? "page-transition--intro-leaving" : ""
      } ${isLeaving ? "page-transition--leaving" : ""}`}
    >
      <div className="page-transition__content">
        <div className="page-transition__logo">
          <img src={currentLogo} alt="Fess" />
        </div>

        <span className="page-transition__line" />

        <p className="page-transition__quote">
          Curious by nature.
          <br />
          Intentional by design.
        </p>

        <span className="page-transition__signature">FESS / 2026</span>
      </div>
    </div>
  );
};

export default PageTransition;
