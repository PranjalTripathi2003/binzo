import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import styles from "./Navbar.module.css";
import { useEffect, useRef, useState } from "react";
import { getCurrentUser, logout, type AuthUser } from "../../services/auth";
import { useProductsQuery } from "../../services/catalog";
import AuthModal from "../AuthModal/AuthModal";
import { useCart } from "../../context/CartContext";
import {
  addressQueryKeys,
  useAddressesQuery,
  createAddress,
  type Address,
} from "../../services/addresses";
import LocationMap from "./LocationMap";
import { createOrder, orderQueryKeys } from "../../services/orders";
import { getStoredDeliveryMinutes } from "../../utils/delivery";

const loadRazorpayScript = () => {
  return new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

type NavbarProps = {
  onLogoClick?: () => void;
};

const Navbar = ({ onLogoClick }: NavbarProps) => {
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [deliveryMinutes] = useState(getStoredDeliveryMinutes);
  const [locationLabel, setLocationLabel] = useState("Detecting location...");
  const [locationRequestId, setLocationRequestId] = useState(0);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const accountDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [addressSelectorOpen, setAddressSelectorOpen] = useState(false);

  // Map / Add Address Modal state
  const [showMapModal, setShowMapModal] = useState(false);
  const [mapCenter, setMapCenter] = useState<[number, number]>([
    28.6139, 77.209,
  ]); // Delhi default
  const [mapAddressText, setMapAddressText] = useState("");
  const [formHouseNo, setFormHouseNo] = useState("");
  const [formFloor, setFormFloor] = useState("");
  const [formNearbyLandmark, setFormNearbyLandmark] = useState("");
  const [formAddressLabelType, setFormAddressLabelType] = useState<
    "Home" | "Work" | "Hotel" | "Other"
  >("Home");
  const [formCustomLabel, setFormCustomLabel] = useState("");
  const [formReceiverName, setFormReceiverName] = useState("");
  const [formReceiverPhone, setFormReceiverPhone] = useState("");
  const [formError, setFormError] = useState("");
  const [formSubmitting, setFormSubmitting] = useState(false);

  const {
    itemCount,
    totalAmount,
    items,
    refreshCart,
    setVariantQuantity,
    mergeLocalCart,
  } = useCart();
  const addressesQuery = useAddressesQuery(isCartOpen && Boolean(user));
  const addresses = addressesQuery.data ?? [];
  const activeSelectedAddress = selectedAddress ?? addresses.find((address) => address.is_default) ?? addresses[0] ?? null;
  const normalizedSearch = debouncedSearchQuery.trim();
  const searchQueryResult = useProductsQuery(
    undefined,
    normalizedSearch.length >= 2 ? normalizedSearch : undefined,
    normalizedSearch.length >= 2,
  );
  const searchResults = normalizedSearch.length >= 2
    ? (searchQueryResult.data ?? []).slice(0, 6)
    : [];
  const isSearchLoading = normalizedSearch.length >= 2 && searchQueryResult.isPending;

  useEffect(() => {
    document.body.style.overflow = isCartOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [isCartOpen]);

  useEffect(() => {
    if (isCartOpen && itemCount === 0) {
      setIsCartOpen(false);
    }
  }, [isCartOpen, itemCount]);

  // Request user current location for map default coordinates
  useEffect(() => {
    if (showMapModal && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setMapCenter([pos.coords.latitude, pos.coords.longitude]);
          fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`,
          )
            .then((res) => res.json())
            .then((data) => {
              if (data && data.display_name) {
                setMapAddressText(data.display_name);
              }
            })
            .catch(() => {});
        },
        () => {},
      );
    }
  }, [showMapModal]);

  const handleMapLocationChange = (
    lat: number,
    lng: number,
    addressText: string,
  ) => {
    setMapCenter([lat, lng]);
    setMapAddressText(addressText);
  };

  const handleSaveMapAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formHouseNo.trim()) {
      setFormError("Flat / House no / Building name is required.");
      return;
    }
    setFormSubmitting(true);
    setFormError("");

    // Combine complete address string
    const completeAddressString = [
      formHouseNo.trim(),
      formFloor.trim() ? `Floor ${formFloor.trim()}` : "",
      mapAddressText,
      formNearbyLandmark.trim() ? `Near ${formNearbyLandmark.trim()}` : "",
    ]
      .filter(Boolean)
      .join(", ");

    const labelName =
      formAddressLabelType === "Other" && formCustomLabel.trim()
        ? formCustomLabel.trim()
        : formAddressLabelType;

    try {
      const created = await createAddress({
        label: labelName,
        address: completeAddressString,
        is_default: addresses.length === 0, // default if first address
      });

      await queryClient.invalidateQueries({ queryKey: addressQueryKeys.list() });
      setSelectedAddress(created);
      setShowMapModal(false);

      // Clear form
      setFormHouseNo("");
      setFormFloor("");
      setFormNearbyLandmark("");
      setFormCustomLabel("");
      setFormReceiverName("");
      setFormReceiverPhone("");
    } catch {
      setFormError("Failed to save address. Please try again.");
    } finally {
      setFormSubmitting(false);
    }
  };

  const handlePayNow = async () => {
    if (!user) {
      setAuthModal("login");
      return;
    }
    if (!activeSelectedAddress) {
      setFormError("Please select or add a delivery address.");
      setAddressSelectorOpen(true);
      return;
    }

    setFormSubmitting(true);
    setFormError("");

    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setFormError("Failed to load Razorpay payment gateway. Please try again.");
        setFormSubmitting(false);
        return;
      }

      const options = {
        key: "rzp_test_TMSFHLlbOpBdfe",
        amount: (totalAmount + 10) * 100, // INR in Paisa
        currency: "INR",
        name: "Binzo",
        description: "Grocery Order Payment",
        handler: async (_paymentResponse: any) => {
          try {
            const order = await createOrder({
              address_id: activeSelectedAddress.id,
              delivery_eta_minutes: deliveryMinutes,
            });
            await refreshCart();
            await queryClient.invalidateQueries({ queryKey: orderQueryKeys.lists() });
            setIsCartOpen(false);
            setFormSubmitting(false);
            navigate(`/order/${order.id}`);
          } catch (err: any) {
            console.error("Order creation failed after payment:", err);
            setFormError("Payment succeeded but order creation failed. Please contact support.");
            setFormSubmitting(false);
          }
        },
        prefill: {
          name: user.name || "",
          email: user.email || "",
        },
        theme: {
          color: "#4F46E5",
        },
        modal: {
          ondismiss: () => {
            setFormSubmitting(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Razorpay error", err);
      setFormError("An error occurred during payment init.");
      setFormSubmitting(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        accountDropdownRef.current &&
        !accountDropdownRef.current.contains(event.target as Node)
      ) {
        setIsAccountOpen(false);
      }
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUser(null);
      return;
    }

    getCurrentUser()
      .then((currentUser) => setUser(currentUser))
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearchQuery(searchQuery), 250);
    return () => window.clearTimeout(handle);
  }, [searchQuery]);

  useEffect(() => {
    const openLogin = () => setAuthModal("login");
    window.addEventListener("binzo-open-login", openLogin);
    return () => window.removeEventListener("binzo-open-login", openLogin);
  }, []);

  useEffect(() => {
    const savedLocation = localStorage.getItem("delivery_location_label");
    if (savedLocation && locationRequestId === 0) {
      setLocationLabel(savedLocation);
      return;
    }

    if (!navigator.geolocation) {
      setLocationLabel("Set delivery location");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
          );
          const data = await response.json();
          const address = data.address ?? {};
          const locality =
            address.neighbourhood ??
            address.suburb ??
            address.city_district ??
            address.city ??
            address.town ??
            address.village;
          const region = address.state ?? address.county;
          const nextLabel = [locality, region].filter(Boolean).join(", ");

          if (nextLabel) {
            localStorage.setItem("delivery_location_label", nextLabel);
            setLocationLabel(nextLabel);
          } else {
            setLocationLabel("Location detected");
          }
        } catch {
          setLocationLabel("Location detected");
        }
      },
      () => {
        setLocationLabel("Set delivery location");
      },
      { enableHighAccuracy: false, maximumAge: 600000, timeout: 8000 },
    );
  }, [locationRequestId]);

  const handleAuthSuccess = async (loggedInUser: AuthUser) => {
    setUser(loggedInUser);
    window.dispatchEvent(new Event("binzo-auth-changed"));
    setIsAccountOpen(false);
    await mergeLocalCart();
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      setUser(null);
      window.dispatchEvent(new Event("binzo-auth-changed"));
      setIsAccountOpen(false);
    }
  };

  return (
    <>
      <nav className={styles.navbar}>
        <div className={styles.left}>
          <h1 className={styles.logo}>
            <span
              className={styles.logoPrimary}
              onClick={() => {
                navigate("/");
                if (onLogoClick) onLogoClick();
              }}
            >
              Bin
            </span>
            <span
              className={styles.logoAccent}
              onClick={() => {
                navigate("/");
                if (onLogoClick) onLogoClick();
              }}
            >
              zo
            </span>
          </h1>
          <button
            type="button"
            className={styles.delivery}
            onClick={() => {
              localStorage.removeItem("delivery_location_label");
              setLocationLabel("Detecting location...");
              setLocationRequestId((current) => current + 1);
            }}
            aria-label="Detect delivery location"
          >
            <span className={styles.deliveryTime}>
              Delivery in {deliveryMinutes} minutes
            </span>
            <span className={styles.deliveryLocation}>{locationLabel}</span>
          </button>
        </div>

        <div className={styles.center}>
          <div className={styles.searchBox} ref={searchContainerRef}>
            <i className="fa-solid fa-magnifying-glass"></i>
            <input
              type="search"
              placeholder="Search for Grocery..."
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              aria-label="Search for Grocery"
            />

            {isSearchOpen && (
              <div className={styles.searchResultsPanel}>
                {searchQuery.trim().length < 2 ? (
                  <div className={styles.searchEmptyState}>
                    Type at least two characters to search.
                  </div>
                ) : isSearchLoading ? (
                  <div className={styles.searchEmptyState}>Searching...</div>
                ) : searchResults.length > 0 ? (
                  <>
                    <div className={styles.searchResultCount}>
                      Showing {searchResults.length} best match
                      {searchResults.length === 1 ? "" : "es"} for "
                      {searchQuery}"
                    </div>
                    {searchResults.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        className={styles.searchResultItem}
                        onClick={() => {
                          setSearchQuery("");
                          setDebouncedSearchQuery("");
                          setIsSearchOpen(false);
                          navigate(`/product/${product.id}`);
                        }}
                      >
                        <img
                          src={product.image}
                          alt={product.title}
                          className={styles.searchResultImage}
                        />
                        <div className={styles.searchResultText}>
                          <span className={styles.searchResultTitle}>
                            {product.title}
                          </span>
                        </div>
                      </button>
                    ))}
                  </>
                ) : (
                  <div className={styles.searchEmptyState}>
                    No results found for "{searchQuery}"
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className={styles.right}>
          {user ? (
            <div className={styles.accountMenu}>
              <button
                className={styles.accountButton}
                onClick={() => setIsAccountOpen((isOpen) => !isOpen)}
                aria-expanded={isAccountOpen}
                aria-haspopup="menu"
              >
                Account
                <i className="fa-solid fa-caret-down"></i>
              </button>

              {isAccountOpen && (
                <div
                  className={styles.dropdown}
                  role="menu"
                  ref={accountDropdownRef}
                >
                  <button
                    type="button"
                    className={styles.mobileAccountClose}
                    aria-label="Close account menu"
                    onClick={() => setIsAccountOpen(false)}
                  >
                    <i className="fa-solid fa-arrow-left" aria-hidden="true" />
                    <span>Account</span>
                  </button>
                  <h3>{user.name ?? user.email}</h3>
                  <p className={styles.phone}>{user.email}</p>
                  {user.role === "admin" && (
                    <button
                      className={`${styles.dropdownItem} ${styles.adminItem}`}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsAccountOpen(false);
                        navigate("/admin");
                      }}
                    >
                      <i
                        className="fa-solid fa-shield-halved"
                        aria-hidden="true"
                      />
                      Admin Panel
                    </button>
                  )}
                  <h4 className={styles.accountSectionTitle}>Your Information</h4>
                  <button
                    className={styles.dropdownItem}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsAccountOpen(false);
                      navigate("/orders/addresses");
                    }}
                  >
                    <i
                      className="fa-solid fa-location-dot"
                      aria-hidden="true"
                    />
                    Address Book
                  </button>
                  <button
                    className={styles.dropdownItem}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsAccountOpen(false);
                      navigate("/orders");
                    }}
                  >
                    <i className="fa-solid fa-receipt" aria-hidden="true" />
                    Order History
                  </button>
                  <button
                    className={styles.dropdownItem}
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    <i
                      className="fa-solid fa-right-from-bracket"
                      aria-hidden="true"
                    />
                    Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              className={styles.authButton}
              onClick={() => setAuthModal("login")}
            >
              Login / Signup
            </button>
          )}

          <button
            className={`${styles.cartButton} ${
              itemCount > 0 ? styles.cartButtonActive : ""
            }`}
            disabled={itemCount === 0}
            onClick={() => {
              if (itemCount === 0) return;
              setIsAccountOpen(false);
              setIsCartOpen(true);
              refreshCart();
            }}
          >
            <i className="fa-solid fa-cart-shopping"></i>
            {itemCount > 0 ? (
              <span className={styles.cartSummary}>
                <strong>
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </strong>
                <span>₹{totalAmount}</span>
              </span>
            ) : (
              "My Cart"
            )}
          </button>
        </div>
      </nav>

      {isCartOpen && (
        <div
          className={styles.cartOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart"
          onClick={() => setIsCartOpen(false)}
        >
          <aside
            className={styles.cartPanel}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className={styles.cartCloseButton}
              onClick={() => setIsCartOpen(false)}
              aria-label="Close cart"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div className={styles.cartPanelContent}>
              <section className={styles.cartCard}>
                <div className={styles.deliveryHeader}>
                  <i className="fa-solid fa-stopwatch"></i>
                  <div>
                    <h2>Delivery in {deliveryMinutes} minutes</h2>
                    <p>
                      Shipment of {itemCount}{" "}
                      {itemCount === 1 ? "item" : "items"}
                    </p>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className={styles.emptyCartMessage}>
                    <p>Your cart is empty.</p>
                  </div>
                ) : (
                  items.map((item) => {
                    const variant = item.product_variants;
                    const imageUrl =
                      variant?.product_variant_images?.[0]?.image_url ??
                      variant?.image_url ??
                      "/images/milk.png";

                    return (
                      <div key={item.id} className={styles.cartItem}>
                        <div className={styles.itemImage}>
                          <img
                            src={imageUrl}
                            alt={variant?.products?.name ?? "Product image"}
                            className={styles.itemImageImg}
                          />
                        </div>
                        <div className={styles.itemInfo}>
                          <h3>
                            {item.product_variants?.products?.name ?? "Product"}
                          </h3>
                          <p>{item.product_variants?.unit ?? "Qty."}</p>
                        </div>
                        <div className={styles.quantityControl}>
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                              setVariantQuantity(
                                item.variant_id,
                                item.quantity - 1,
                              )
                            }
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() =>
                              setVariantQuantity(
                                item.variant_id,
                                item.quantity + 1,
                              )
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>

              <section className={styles.cartCard}>
                <h2 className={styles.cardTitle}>Bill Details</h2>
                <div className={styles.billRow}>
                  <span>
                    <i className="fa-solid fa-receipt"></i>
                    Items Total
                  </span>
                  <strong>₹{totalAmount}</strong>
                </div>
                <div className={styles.billRow}>
                  <span>
                    <i className="fa-solid fa-motorcycle"></i>
                    Delivery Charge
                  </span>
                  <strong>₹10</strong>
                </div>
                <div className={`${styles.billRow} ${styles.grandTotal}`}>
                  <span>Grand Total</span>
                  <strong>₹{totalAmount + 10}</strong>
                </div>
              </section>

              <section className={styles.cartCard}>
                <h2 className={styles.cardTitle}>Cancellation Policy</h2>
                <p className={styles.policyText}>
                  Orders cannot be cancelled once packed for delivery. In case
                  of unexpected delays, a refund will be provided, if
                  applicable.
                </p>
              </section>
            </div>

            <section className={`${styles.cartCard} ${styles.cartFooter}`}>
              {/* Delivery address row */}
              <div
                className={styles.addressHeader}
                onClick={() => user && setAddressSelectorOpen(true)}
                style={{ cursor: user ? "pointer" : "default" }}
              >
                <i className="fa-solid fa-location-dot"></i>
                <div className={styles.addressHeaderBody}>
                  <div className={styles.addressHeaderTop}>
                    <div>
                      <h2>
                        Delivering to{" "}
                        {user?.name ?? user?.email ?? "Your Location"}
                      </h2>
                      <p>
                        {user
                          ? activeSelectedAddress
                            ? activeSelectedAddress.address
                            : "No saved address — click to add"
                          : locationLabel}
                      </p>
                    </div>
                    {user && (
                      <button
                        type="button"
                        className={styles.changeAddressBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          setAddressSelectorOpen(true);
                        }}
                      >
                        Change
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {formError && (
                <p className={styles.mapFormError} style={{ margin: '0.75rem 1.25rem 0', textAlign: 'center' }}>
                  {formError}
                </p>
              )}

              <div className={styles.payBar}>
                <span>
                  <strong>₹{totalAmount + 10}</strong>
                  Total
                </span>
                <button
                  type="button"
                  onClick={handlePayNow}
                  disabled={formSubmitting}
                >
                  {formSubmitting ? "Processing..." : "Pay Now"}
                </button>
              </div>
            </section>
          </aside>
        </div>
      )}

      {/* Select Delivery Address Side Panel Overlay */}
      {addressSelectorOpen && (
        <div
          className={styles.sidePanelOverlay}
          onClick={() => setAddressSelectorOpen(false)}
        >
          <aside
            className={styles.addressSidePanel}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.sidePanelHeader}>
              <button
                type="button"
                className={styles.sidePanelBackBtn}
                onClick={() => setAddressSelectorOpen(false)}
                aria-label="Back"
              >
                <i className="fa-solid fa-arrow-left" />
              </button>
              <h2>Select delivery address</h2>
            </div>

            <button
              type="button"
              className={styles.addAddressActionRow}
              onClick={() => {
                setShowMapModal(true);
                setAddressSelectorOpen(false);
              }}
            >
              <i className="fa-solid fa-plus" />
              <span>Add a new address</span>
            </button>

            <div className={styles.savedAddressesList}>
              <h3>Your saved address</h3>
              {addresses.length === 0 ? (
                <p className={styles.noAddressesText}>
                  No addresses saved yet.
                </p>
              ) : (
                addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    className={`${styles.savedAddressRow} ${activeSelectedAddress?.id === addr.id ? styles.selectedSavedAddress : ""}`}
                    onClick={() => {
                      setSelectedAddress(addr);
                      setAddressSelectorOpen(false);
                    }}
                  >
                    <div className={styles.addressIconWrapper}>
                      <i
                        className={
                          addr.label.toLowerCase() === "home"
                            ? "fa-solid fa-house"
                            : addr.label.toLowerCase() === "work"
                              ? "fa-solid fa-briefcase"
                              : addr.label.toLowerCase() === "hotel"
                                ? "fa-solid fa-hotel"
                                : "fa-solid fa-location-dot"
                        }
                      />
                    </div>
                    <div className={styles.addressRowInfo}>
                      <h4>{addr.label}</h4>
                      <p>{addr.address}</p>
                    </div>
                    {activeSelectedAddress?.id === addr.id && (
                      <i
                        className="fa-solid fa-circle-check"
                        style={{
                          color: "#4F46E5",
                          fontSize: "1.2rem",
                          marginLeft: "auto",
                        }}
                      />
                    )}
                  </button>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Interactive Map Modal Overlay */}
      {showMapModal && (
        <div className={styles.mapModalOverlay}>
          <div className={styles.mapModal}>
            <button
              type="button"
              className={styles.closeMapModalBtn}
              onClick={() => setShowMapModal(false)}
              aria-label="Close Map Modal"
            >
              <i className="fa-solid fa-xmark" />
            </button>

            <div className={styles.mapModalContainer}>
              {/* Left Side: Map Selector */}
              <div className={styles.mapSection}>
                <div className={styles.mapSearchBox}>
                  <i className="fa-solid fa-magnifying-glass" />
                  <input
                    type="text"
                    value={mapAddressText}
                    onChange={(e) => setMapAddressText(e.target.value)}
                    placeholder="Search delivery location..."
                  />
                  {mapAddressText && (
                    <button type="button" onClick={() => setMapAddressText("")}>
                      <i className="fa-solid fa-xmark" />
                    </button>
                  )}
                </div>

                <div className={styles.leafletWrapper}>
                  <LocationMap
                    center={mapCenter}
                    onLocationChange={handleMapLocationChange}
                  />
                </div>

                <div className={styles.mapOverlayFooter}>
                  <div className={styles.mapPinIndicator}>
                    <i className="fa-solid fa-location-crosshairs" />
                    <div>
                      <h5>Delivering your order to</h5>
                      <p>{mapAddressText || "Locating..."}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Side: Complete Address Entry Form */}
              <div className={styles.detailsFormSection}>
                <h3>Enter complete address</h3>
                <form onSubmit={handleSaveMapAddress}>
                  <div className={styles.fieldGroup}>
                    <label>Save address as *</label>
                    <div className={styles.labelTypeRow}>
                      {(["Home", "Work", "Hotel", "Other"] as const).map(
                        (type) => (
                          <button
                            key={type}
                            type="button"
                            className={`${styles.labelTypeBtn} ${formAddressLabelType === type ? styles.labelTypeBtnSelected : ""}`}
                            onClick={() => setFormAddressLabelType(type)}
                          >
                            <i
                              className={
                                type === "Home"
                                  ? "fa-solid fa-house"
                                  : type === "Work"
                                    ? "fa-solid fa-briefcase"
                                    : type === "Hotel"
                                      ? "fa-solid fa-hotel"
                                      : "fa-solid fa-location-dot"
                              }
                            />
                            {type}
                          </button>
                        ),
                      )}
                    </div>
                    {formAddressLabelType === "Other" && (
                      <input
                        type="text"
                        className={styles.mapFormInput}
                        placeholder="Custom label (e.g. Parents, Gym)"
                        value={formCustomLabel}
                        onChange={(e) => setFormCustomLabel(e.target.value)}
                      />
                    )}
                  </div>

                  <div className={styles.fieldGroup}>
                    <input
                      type="text"
                      className={styles.mapFormInput}
                      placeholder="Flat / House no / Building name *"
                      value={formHouseNo}
                      onChange={(e) => setFormHouseNo(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <input
                      type="text"
                      className={styles.mapFormInput}
                      placeholder="Floor (optional)"
                      value={formFloor}
                      onChange={(e) => setFormFloor(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Area / Sector / Locality *</label>
                    <div className={styles.readOnlyLocalityText}>
                      {mapAddressText || "Checking address details..."}
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <input
                      type="text"
                      className={styles.mapFormInput}
                      placeholder="Nearby landmark (optional)"
                      value={formNearbyLandmark}
                      onChange={(e) => setFormNearbyLandmark(e.target.value)}
                    />
                  </div>

                  <p className={styles.detailsHelpText}>
                    Enter your details for seamless delivery experience
                  </p>

                  <div className={styles.fieldGroup}>
                    <input
                      type="text"
                      className={styles.mapFormInput}
                      placeholder="Your name *"
                      value={formReceiverName}
                      onChange={(e) => setFormReceiverName(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <input
                      type="text"
                      className={styles.mapFormInput}
                      placeholder="Your phone number (optional)"
                      value={formReceiverPhone}
                      onChange={(e) => setFormReceiverPhone(e.target.value)}
                    />
                  </div>

                  {formError && (
                    <p className={styles.mapFormError}>{formError}</p>
                  )}

                  <button
                    type="submit"
                    className={styles.mapFormSubmitBtn}
                    disabled={formSubmitting}
                  >
                    {formSubmitting ? "Saving Address..." : "Save Address"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {authModal && (
        <AuthModal
          mode={authModal}
          onClose={() => setAuthModal(null)}
          onAuthSuccess={handleAuthSuccess}
        />
      )}
    </>
  );
};

export default Navbar;
