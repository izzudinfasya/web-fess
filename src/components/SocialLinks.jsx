import { useEffect, useState } from "react";
import { FaInstagram, FaTiktok } from "react-icons/fa";
import { FiMail } from "react-icons/fi";

import { supabase } from "../lib/supabase";

import "./sociallinks.css";

const iconMap = {
  tiktok: <FaTiktok />,
  instagram: <FaInstagram />,
  email: <FiMail />,
};

const SocialLinks = () => {
  const [socials, setSocials] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchSocials = async () => {
      try {
        const { data, error } = await supabase
          .from("social_links")
          .select("id, name, url, display_value, display_label, icon_key")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (error) {
          console.error("Failed to load social links:", error);
          return;
        }

        if (!cancelled) {
          setSocials(data || []);
        }
      } catch (error) {
        console.error("Failed to load social links:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSocials();

    return () => {
      cancelled = true;
    };
  }, []);

  // LOADING
  if (loading) {
    return (
      <div className="social-links social-links--loading">
        <div className="social-links__loading-spinner" />
        <span>LOADING</span>
      </div>
    );
  }

  return (
    <div className="social-links">
      {socials.map((social) => {
        const isEmail = social.icon_key === "email";

        return (
          <a
            key={social.id}
            href={social.url}
            target={isEmail ? undefined : "_blank"}
            rel={isEmail ? undefined : "noopener noreferrer"}
            aria-label={`${social.name} - ${social.display_value} ${social.display_label}`}
            className="social-links__item"
          >
            <span className="social-links__icon">
              {iconMap[social.icon_key]}
            </span>

            <span className="social-links__info">
              <span className="social-links__value">
                {social.display_value}
              </span>

              <span className="social-links__label">
                {social.display_label}
              </span>
            </span>
          </a>
        );
      })}
    </div>
  );
};

export default SocialLinks;
