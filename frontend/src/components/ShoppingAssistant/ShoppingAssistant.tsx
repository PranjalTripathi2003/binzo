import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  sendAssistantTurn,
  type AssistantTurn,
  type PendingCartChangePreview,
  type AssistantProductPreview,
} from "../../services/assistant";
import styles from "./ShoppingAssistant.module.css";

type ChatMessage = AssistantTurn & {
  pendingCartChanges?: PendingCartChangePreview[];
  products?: AssistantProductPreview[];
};

const welcomeMessage =
  "Hi! I’m Binzo’s AI assistant. How can I help with your order today?";

const suggestedPrompts = [
  { label: "Track my order", message: "How do I track my order?" },
  {
    label: "Delivery questions",
    message: "What delivery information can you tell me?",
  },
];

function SparkleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M24 2.5 30.1 18 45.5 24l-15.4 6.1L24 45.5l-6.1-15.4L2.5 24 17.9 18 24 2.5Z" />
    </svg>
  );
}

function renderInlineFormatting(text: string) {
  return text.split(/(\*\*.*?\*\*)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

function renderAssistantText(text: string) {
  return text.split("\n").map((line, index) => {
    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    if (!line.trim()) return <div className={styles.messageLineBreak} key={index} />;

    if (bullet) {
      return (
        <p className={styles.assistantBullet} key={index}>
          <span aria-hidden="true">•</span>
          <span>{renderInlineFormatting(bullet[1])}</span>
        </p>
      );
    }

    return <p key={index}>{renderInlineFormatting(line)}</p>;
  });
}

const ShoppingAssistant = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: welcomeMessage },
  ]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(
    Boolean(localStorage.getItem("access_token")),
  );
  const [error, setError] = useState("");
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const element = messagesRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [isOpen, messages, isSending]);

  useEffect(() => {
    const syncAuth = () =>
      setIsAuthenticated(Boolean(localStorage.getItem("access_token")));
    window.addEventListener("focus", syncAuth);
    window.addEventListener("storage", syncAuth);
    window.addEventListener("binzo-auth-changed", syncAuth);
    return () => {
      window.removeEventListener("focus", syncAuth);
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("binzo-auth-changed", syncAuth);
    };
  }, []);

  useEffect(() => {
    if (isOpen && isAuthenticated) inputRef.current?.focus();
  }, [isOpen, isAuthenticated]);

  const submitTurn = async (message: string, confirmationId?: string) => {
    const content = message.trim();
    if (!content || isSending || !isAuthenticated) return;

    const priorMessages = messages;
    setMessages((current) => [...current, { role: "user", content }]);
    setDraft("");
    setError("");
    setIsSending(true);

    try {
      const reply = await sendAssistantTurn({
        message: content,
        history: priorMessages.map(({ role, content: turnContent }) => ({
          role,
          content: turnContent,
        })),
        confirmationId,
      });
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: reply.text || "I couldn’t produce a response for that turn.",
          pendingCartChanges: reply.pendingCartChanges,
          products: reply.products,
        },
      ]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The assistant request failed. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitTurn(draft);
  };

  return (
    <div className={styles.widget}>
      {isOpen && (
        <section
          className={styles.chatPanel}
          role="dialog"
          aria-modal="false"
          aria-label="Binzo AI Assistant"
        >
          <header className={styles.chatHeader}>
            <div className={styles.headerMark} aria-hidden="true">
              <SparkleMark />
            </div>
            <div className={styles.headerCopy}>
              <h2>Binzo AI Assistant</h2>
              <p><span /> Online</p>
            </div>
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </header>

          {!isAuthenticated ? (
            <div className={styles.signInNotice}>
              <p>Sign in to chat with Binzo’s assistant and use your account’s cart and order tools.</p>
              <button type="button" onClick={() => window.dispatchEvent(new Event("binzo-open-login"))}>
                Sign in to Binzo
              </button>
            </div>
          ) : (
            <>
              <div className={styles.messages} ref={messagesRef} aria-live="polite">
                {messages.map((message, index) => (
                  <article
                    key={`${index}-${message.role}`}
                    className={`${styles.messageRow} ${message.role === "user" ? styles.userRow : styles.assistantRow}`}
                  >
                    <div
                      className={`${styles.messageBubble} ${message.role === "user" ? styles.userBubble : styles.assistantBubble}`}
                    >
                      {message.role === "assistant" ? (
                        <div className={styles.assistantText}>
                          {renderAssistantText(message.content)}
                        </div>
                      ) : (
                        <p>{message.content}</p>
                      )}
                      {message.products?.map((product) => (
                        <Link
                          className={styles.productResult}
                          key={product.id}
                          to={`/product/${product.id}`}
                          aria-label={`View ${product.name}`}
                        >
                          {product.imageUrl ? (
                            <img src={product.imageUrl} alt="" />
                          ) : (
                            <span className={styles.productImagePlaceholder} aria-hidden="true">
                              <i className="fa-solid fa-basket-shopping" />
                            </span>
                          )}
                          <span className={styles.productResultName}>{product.name}</span>
                          <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                        </Link>
                      ))}
                      {message.pendingCartChanges?.map((change) => (
                        <section
                          className={styles.confirmationCard}
                          key={change.confirmationId}
                        >
                          <strong>Review cart change</strong>
                          <p className={styles.confirmationDetail}>
                            {change.quantity} × {change.productName} ({change.unit})
                          </p>
                          <p className={styles.confirmationPrice}>
                            ₹{change.quotedUnitPrice} each · ₹{change.subtotal} total
                          </p>
                          <div className={styles.confirmationActions}>
                            <button
                              type="button"
                              className={styles.rejectButton}
                              disabled={isSending}
                              onClick={() => void submitTurn("no", change.confirmationId)}
                            >
                              No, cancel
                            </button>
                            <button
                              type="button"
                              className={styles.confirmButton}
                              disabled={isSending}
                              onClick={() => void submitTurn("yes", change.confirmationId)}
                            >
                              Yes, add to cart
                            </button>
                          </div>
                        </section>
                      ))}
                    </div>
                  </article>
                ))}
                {isSending && (
                  <div className={`${styles.messageRow} ${styles.assistantRow}`}>
                    <div className={`${styles.messageBubble} ${styles.assistantBubble} ${styles.thinking}`}>
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                )}
              </div>

              {!isSending && messages[messages.length - 1]?.role === "assistant" && (
                <div className={styles.suggestedPrompts}>
                  {suggestedPrompts.map((prompt) => (
                    <button
                      type="button"
                      key={prompt.label}
                      disabled={isSending}
                      onClick={() => void submitTurn(prompt.message)}
                    >
                      {prompt.label}
                      <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}

              <footer className={styles.composerArea}>
                {error && <p className={styles.errorMessage}>{error}</p>}
                <form className={styles.composer} onSubmit={handleSubmit}>
                  <textarea
                    ref={inputRef}
                    value={draft}
                    maxLength={1000}
                    rows={1}
                    placeholder="Type your message…"
                    aria-label="Message the shopping assistant"
                    disabled={isSending}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void submitTurn(draft);
                      }
                    }}
                  />
                  <button
                    type="submit"
                    className={styles.sendButton}
                    disabled={!draft.trim() || isSending}
                    aria-label="Send message"
                  >
                    <i className="fa-solid fa-paper-plane" />
                  </button>
                </form>
                <p className={styles.safetyNote}>AI can make mistakes.</p>
              </footer>
            </>
          )}
        </section>
      )}

      {!isOpen && (
        <button
          type="button"
          className={styles.launcher}
          onClick={() => setIsOpen(true)}
          aria-label="Open Binzo AI Assistant"
          aria-expanded={false}
        >
          <SparkleMark />
        </button>
      )}
    </div>
  );
};

export default ShoppingAssistant;
