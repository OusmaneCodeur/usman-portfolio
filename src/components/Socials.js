import { FaFacebookF, FaGithub, FaInstagram, FaLinkedin } from "react-icons/fa";
import { FaTiktok } from "react-icons/fa6";
import { usePortfolioData } from "../context/PortfolioDataContext";

export default function Socials({ includeFooterNetworks = false }) {
  const { profile } = usePortfolioData();

  const items = [
    { url: profile.github, label: "GitHub", key: "social:github", Icon: FaGithub },
    { url: profile.linkedin, label: "LinkedIn", key: "social:linkedin", Icon: FaLinkedin },
    ...(includeFooterNetworks ? [
      { url: "https://www.facebook.com/profile.php?id=61593199731549", label: "Facebook", key: "social:facebook", Icon: FaFacebookF },
      { url: "https://www.instagram.com/usmandigitalgeek/", label: "Instagram", key: "social:instagram", Icon: FaInstagram },
      { url: "https://www.tiktok.com/@usmandigitalgeek", label: "TikTok", key: "social:tiktok", Icon: FaTiktok },
    ] : []),
  ].filter((i) => i.url);
  if (!items.length) return null;
  return (
    <div className={`socials${includeFooterNetworks ? " socials--footer" : ""}`}>
      {items.map(({ url, label, key, Icon }) => (
        <a key={label} data-analytics-key={key} className="icon-btn" href={url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
          <Icon aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}
