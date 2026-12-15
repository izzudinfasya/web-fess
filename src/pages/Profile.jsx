import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  FiUser,
  FiCamera,
  FiSave,
  FiCheckCircle,
  FiAlertCircle,
  FiInstagram,
  FiMail,
  FiLink,
} from "react-icons/fi";
import { FaTiktok } from "react-icons/fa";

import { supabase } from "../lib/supabase";
import "./Profile.css";

const initialSocials = {
  TikTok: {
    url: "",
    display_value: "",
  },
  Instagram: {
    url: "",
    display_value: "",
  },
  Email: {
    email: "",
  },
};

const Profile = ({ theme }) => {
  const themeClass = theme || "dark";

  const [userId, setUserId] = useState(null);

  const [displayName, setDisplayName] = useState("Fess");
  const [username, setUsername] = useState("@fesnotyours");
  const [bio, setBio] = useState("Desk Setup & Tech Creator");

  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarFile, setAvatarFile] = useState(null);

  const [socials, setSocials] = useState(initialSocials);

  const [loading, setLoading] = useState(true);
  const [showContent, setShowContent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const { pageTitle, pageSection } = useOutletContext();

  // FETCH PROFILE
  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please sign in again.");

        setUserId(user.id);

        const { data: profile, error: profileError } = await supabase
          .from("creator_profile")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        const { data: socialData, error: socialError } = await supabase
          .from("social_links")
          .select("*")
          .eq("user_id", user.id)
          .order("sort_order", { ascending: true });

        if (socialError) throw socialError;

        if (profile) {
          setDisplayName(profile.display_name || "Fess");
          setUsername(profile.username || "@fesnotyours");
          setBio(profile.bio || "Desk Setup & Tech Creator");
          setAvatarUrl(profile.avatar_url || "");
        }

        const nextSocials = {
          TikTok: { ...initialSocials.TikTok },
          Instagram: { ...initialSocials.Instagram },
          Email: { ...initialSocials.Email },
        };

        (socialData || []).forEach((item) => {
          if (item.name === "TikTok" || item.name === "Instagram") {
            nextSocials[item.name] = {
              url: item.url || "",
              display_value: item.display_value || "",
            };
          }

          if (item.name === "Email") {
            nextSocials.Email = {
              email: (item.url || "").replace(/^mailto:/, ""),
            };
          }
        });

        setSocials(nextSocials);
      } catch (err) {
        console.error("Failed to load profile:", err);
        setError(err.message || "Failed to load profile.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  // SHOW CONTENT AFTER LOADING
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        setShowContent(true);
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [loading]);

  // HANDLE SOCIAL INPUT
  const handleSocialChange = (platform, field, value) => {
    setSocials((current) => ({
      ...current,
      [platform]: {
        ...current[platform],
        [field]: value,
      },
    }));
  };

  // HANDLE AVATAR
  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      return;
    }

    setError("");
    setSuccess("");
    setAvatarFile(file);
    setAvatarUrl(URL.createObjectURL(file));
  };

  // SAVE PROFILE
  const handleSave = async (event) => {
    event.preventDefault();

    if (!userId) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      let nextAvatarUrl = avatarUrl;

      // UPLOAD AVATAR
      if (avatarFile) {
        const extension = avatarFile.name.split(".").pop() || "jpg";
        const filePath = `${userId}/avatar-${Date.now()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("profile-photos")
          .upload(filePath, avatarFile, {
            cacheControl: "3600",
            contentType: avatarFile.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from("profile-photos")
          .getPublicUrl(filePath);

        nextAvatarUrl = publicUrlData.publicUrl;
      }

      // SAVE CREATOR PROFILE
      const { error: profileError } = await supabase
        .from("creator_profile")
        .upsert(
          {
            user_id: userId,
            display_name: displayName.trim(),
            username: username.trim(),
            bio: bio.trim(),
            avatar_url: nextAvatarUrl || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );

      if (profileError) throw profileError;

      // SAVE TIKTOK
      const tiktok = socials.TikTok;

      const { error: tiktokError } = await supabase.from("social_links").upsert(
        {
          user_id: userId,
          name: "TikTok",
          url: tiktok.url.trim(),
          display_value: tiktok.display_value.trim(),
          display_label: "Followers",
          icon_key: "tiktok",
          sort_order: 1,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "name" },
      );

      if (tiktokError) throw tiktokError;

      // SAVE INSTAGRAM
      const instagram = socials.Instagram;

      const { error: instagramError } = await supabase
        .from("social_links")
        .upsert(
          {
            user_id: userId,
            name: "Instagram",
            url: instagram.url.trim(),
            display_value: instagram.display_value.trim(),
            display_label: "Followers",
            icon_key: "instagram",
            sort_order: 2,
            is_active: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "name" },
        );

      if (instagramError) throw instagramError;

      // SAVE BUSINESS EMAIL
      const email = socials.Email.email.trim();

      const { error: emailError } = await supabase.from("social_links").upsert(
        {
          user_id: userId,
          name: "Email",
          url: `mailto:${email}`,
          display_value: "Contact",
          display_label: "Business inquiries",
          icon_key: "email",
          sort_order: 3,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "name" },
      );

      if (emailError) throw emailError;

      setAvatarUrl(nextAvatarUrl);
      setAvatarFile(null);
      setSuccess("Profile updated successfully.");
    } catch (err) {
      console.error("Failed to save profile:", err);
      setError(err.message || "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  // LOADING
  if (loading) {
    return (
      <main className={`profile-page ${themeClass}`}>
        <div className="profile-loading">
          <span className="profile-spinner" />
          <span>LOADING PROFILE</span>
        </div>
      </main>
    );
  }

  return (
    <main
      className={`profile-page ${themeClass} ${
        showContent ? "profile-page--visible" : ""
      }`}
    >
      <form onSubmit={handleSave}>
        {/* PAGE HEADING */}
        <section className="profile-heading">
          <div>
            <div className="dashboard-breadcrumb">
              <span>{pageSection}</span>
              <span className="dashboard-breadcrumb__separator">/</span>
              <strong>{pageTitle.toUpperCase()}</strong>
            </div>

            <h1>
              Profile<span>.</span>
            </h1>
            <p>Manage your creator identity and social accounts.</p>
          </div>

          <button
            type="submit"
            className="profile-save-button"
            disabled={saving}
          >
            <FiSave />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </section>

        {/* FEEDBACK */}
        {error && (
          <div className="profile-message profile-message--error" role="alert">
            <FiAlertCircle />
            {error}
          </div>
        )}

        {success && (
          <div className="profile-message profile-message--success">
            <FiCheckCircle />
            {success}
          </div>
        )}

        {/* CREATOR PROFILE */}
        <section className="profile-card">
          <div className="profile-card-heading profile-card-heading--creator">
            <div className="profile-card-icon">
              <FiUser />
            </div>

            <div>
              <h2>Creator Profile</h2>
              <p>Your public creator identity.</p>
            </div>
          </div>

          {/* AVATAR */}
          <div className="profile-avatar-section">
            <div className="profile-avatar">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Creator profile" />
              ) : (
                <span>{displayName.charAt(0).toUpperCase() || "F"}</span>
              )}
            </div>

            <div className="profile-avatar-info">
              <strong>Profile Photo</strong>
              <span>JPG, PNG or WEBP. Maximum 5 MB.</span>

              <label className="profile-upload-button">
                <FiCamera />
                <span>Change Photo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarChange}
                />
              </label>
            </div>
          </div>

          {/* DISPLAY NAME */}
          <div className="profile-field">
            <label htmlFor="display-name">Display Name</label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Your creator name"
              required
            />
          </div>

          {/* USERNAME */}
          <div className="profile-field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="@yourusername"
              required
            />
          </div>

          {/* BIO */}
          <div className="profile-field">
            <label htmlFor="bio">Bio</label>
            <textarea
              id="bio"
              rows="3"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Tell people what you create..."
              required
            />
          </div>
        </section>

        {/* SOCIAL ACCOUNTS */}
        <section className="profile-card">
          <div className="profile-card-heading">
            <div className="profile-card-icon">
              <FiLink />
            </div>

            <div>
              <h2>Social Accounts</h2>
              <p>Manage your public social media information.</p>
            </div>
          </div>

          {/* TIKTOK */}
          <div className="profile-social-block">
            <div className="profile-social-heading">
              <FaTiktok />
              <strong>TikTok</strong>
            </div>

            <div className="profile-fields-grid">
              <div className="profile-field">
                <label htmlFor="tiktok-url">Profile URL</label>
                <input
                  id="tiktok-url"
                  type="url"
                  value={socials.TikTok.url}
                  onChange={(event) =>
                    handleSocialChange("TikTok", "url", event.target.value)
                  }
                  placeholder="https://www.tiktok.com/@username"
                  required
                />
              </div>

              <div className="profile-field">
                <label htmlFor="tiktok-followers">Followers</label>
                <input
                  id="tiktok-followers"
                  type="text"
                  value={socials.TikTok.display_value}
                  onChange={(event) =>
                    handleSocialChange(
                      "TikTok",
                      "display_value",
                      event.target.value,
                    )
                  }
                  placeholder="16.1K"
                  required
                />
              </div>
            </div>
          </div>

          {/* INSTAGRAM */}
          <div className="profile-social-block">
            <div className="profile-social-heading">
              <FiInstagram />
              <strong>Instagram</strong>
            </div>

            <div className="profile-fields-grid">
              <div className="profile-field">
                <label htmlFor="instagram-url">Profile URL</label>
                <input
                  id="instagram-url"
                  type="url"
                  value={socials.Instagram.url}
                  onChange={(event) =>
                    handleSocialChange("Instagram", "url", event.target.value)
                  }
                  placeholder="https://www.instagram.com/username"
                  required
                />
              </div>

              <div className="profile-field">
                <label htmlFor="instagram-followers">Followers</label>
                <input
                  id="instagram-followers"
                  type="text"
                  value={socials.Instagram.display_value}
                  onChange={(event) =>
                    handleSocialChange(
                      "Instagram",
                      "display_value",
                      event.target.value,
                    )
                  }
                  placeholder="4K"
                  required
                />
              </div>
            </div>
          </div>

          {/* BUSINESS EMAIL */}
          <div className="profile-social-block">
            <div className="profile-social-heading">
              <FiMail />
              <strong>Business Email</strong>
            </div>

            <div className="profile-field">
              <label htmlFor="business-email">Email Address</label>
              <input
                id="business-email"
                type="email"
                value={socials.Email.email}
                onChange={(event) =>
                  handleSocialChange("Email", "email", event.target.value)
                }
                placeholder="hello@example.com"
                required
              />
            </div>
          </div>
        </section>

        {/* BOTTOM SAVE */}
        <div className="profile-bottom-save">
          <span>Your changes will be reflected on your public website.</span>

          <button
            type="submit"
            className="profile-save-button"
            disabled={saving}
          >
            <FiSave />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>
    </main>
  );
};

export default Profile;
