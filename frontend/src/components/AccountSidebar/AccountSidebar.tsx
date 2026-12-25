import { useNavigate } from "react-router-dom";
import { logout } from "../../services/auth";
import styles from "./AccountSidebar.module.css";

type AccountSidebarProps = {
  activeSection: "addresses" | "orders";
};

/** Shared account navigation used by address, order history, and order detail pages. */
const AccountSidebar = ({ activeSection }: AccountSidebarProps) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Clear the local session even when the server is unavailable.
    }
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    navigate("/");
  };

  return (
    <aside className={styles.sidebar} aria-label="Account navigation">
      <div className={styles.sidebarHeader}>My Account</div>
      <button
        className={`${styles.sidebarLink} ${activeSection === "addresses" ? styles.sidebarLinkActive : ""}`}
        type="button"
        onClick={() => navigate("/orders/addresses")}
      >
        <i className="fa-solid fa-map-location-dot" />
        <span>Saved Addresses</span>
      </button>
      <button
        className={`${styles.sidebarLink} ${activeSection === "orders" ? styles.sidebarLinkActive : ""}`}
        type="button"
        onClick={() => navigate("/orders")}
      >
        <i className="fa-solid fa-receipt" />
        <span>My Orders</span>
      </button>
      <button
        className={styles.sidebarLink}
        type="button"
        onClick={handleLogout}
      >
        <i className="fa-solid fa-right-from-bracket" />
        <span>Logout</span>
      </button>
    </aside>
  );
};

export default AccountSidebar;
