import React, { useEffect, useState, useCallback } from "react";

const ZAF = window.ZAFClient || window.ZAFClientMock || null;

function useZendeskTicketFields() {
  const [fields, setFields] = useState({
    loading: true,
    error: null,
    data: null,
  });

  useEffect(() => {
    if (!ZAF || !ZAF.init) {
      setTimeout(() => {
        setFields({
          loading: false,
          error: null,
          data: {
            requester: { email: "Sincere@april.biz" },
            subject: "Example ticket subject: Billing problem",
            description:
              "I am seeing a billing error. Please help. Here is a long description that will be trimmed.",
          },
        });
      }, 200);
      return;
    }

    const client = ZAF.init();
    client
      .get(["ticket.requester.email", "ticket.subject", "ticket.description"])
      .then((result) => {
        const email = result["ticket.requester.email"] || "";
        const subject = result["ticket.subject"] || "";
        const description = result["ticket.description"] || "";
        setFields({
          loading: false,
          error: null,
          data: { requester: { email }, subject, description },
        });
      })
      .catch((err) =>
        setFields({
          loading: false,
          error: err.message || "Failed to load ticket",
          data: null,
        })
      );
  }, []);

  return fields;
}

function trim(text, n = 140) {
  if (!text) return "";
  return text.length > n ? text.slice(0, n - 1) + "…" : text;
}

export default function SidebarApp() {
  const ticket = useZendeskTicketFields();
  const [loadingData, setLoadingData] = useState(false);
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState("");
  const [tone, setTone] = useState("Friendly");

  const fetchCustomerAndPosts = useCallback(
    async (email) => {
      setLoadingData(true);
      setError(null);
      setUser(null);
      setPosts([]);

      try {
        const uRes = await fetch(
          `https://jsonplaceholder.typicode.com/users?email=${encodeURIComponent(
            email
          )}`
        );
        if (!uRes.ok) throw new Error("User fetch failed");
        const uData = await uRes.json();
        if (!uData || uData.length === 0) {
          setUser(null);
          setDraft("");
          setLoadingData(false);
          return;
        }
        const found = uData[0];
        setUser(found);

        const pRes = await fetch(
          `https://jsonplaceholder.typicode.com/posts?userId=${found.id}`
        );
        if (!pRes.ok) throw new Error("Posts fetch failed");
        const pData = await pRes.json();
        const last3 = (pData || []).slice(-3).reverse();
        setPosts(last3);

        const generated = generateDraft({
          ticketSubject: ticket.data?.subject || "",
          ticketDesc: ticket.data?.description || "",
          user: found,
          tone,
        });
        setDraft(generated);
        setLoadingData(false);
      } catch (err) {
        console.error(err);
        setError(err.message || "Unknown error");
        setLoadingData(false);
      }
    },
    [ticket.data, tone]
  );

  useEffect(() => {
    if (!ticket.loading && ticket.data) {
      fetchCustomerAndPosts(ticket.data.requester.email);
    }
  }, [ticket, fetchCustomerAndPosts]);

  const regenerate = () => {
    if (!ticket.data || !user) return;
    setDraft(
      generateDraft({
        ticketSubject: ticket.data.subject,
        ticketDesc: ticket.data.description,
        user,
        tone,
      })
    );
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      alert("Reply copied to clipboard");
    } catch (e) {
      alert("Copy failed — try manually");
    }
  };

  const refresh = () => {
    if (!ticket.data) return;
    fetchCustomerAndPosts(ticket.data.requester.email);
  };

  return (
    <div
      style={{ fontFamily: "Inter, sans-serif", padding: 12, color: "#333" }}
    >
      <Card title="Ticket">
        {ticket.loading ? (
          <Skeleton height={24} />
        ) : ticket.error ? (
          <ErrorText>{ticket.error}</ErrorText>
        ) : (
          <>
            <Meta label="Email" value={ticket.data.requester.email} />
            <Meta label="Subject" value={trim(ticket.data.subject, 90)} />
            <Meta
              label="Description"
              value={trim(ticket.data.description, 140)}
            />
          </>
        )}
      </Card>

      <Card title="Customer">
        {loadingData ? (
          <>
            <Skeleton width="70%" />
            <Skeleton width="40%" />
          </>
        ) : error ? (
          <ErrorText>
            {error}{" "}
            <button className="btn" onClick={refresh}>
              Retry
            </button>
          </ErrorText>
        ) : !user ? (
          <Meta value="Customer not found" />
        ) : (
          <>
            <Meta label="Name" value={user.name} />
            <Meta label="Company" value={user.company?.name || "-"} />
            <Meta label="City" value={user.address?.city || "-"} />
            <Meta label="Website" value={user.website || "-"} />
          </>
        )}
      </Card>

      <Card title="Last 3 Posts">
        {loadingData ? (
          <>
            <Skeleton width="100%" />
            <Skeleton width="90%" />
            <Skeleton width="80%" />
          </>
        ) : posts.length === 0 ? (
          <Meta value="No posts to show" />
        ) : (
          <ol style={{ margin: 0, paddingLeft: 16 }}>
            {posts.map((p) => (
              <li key={p.id} style={{ fontSize: 13, marginBottom: 4 }}>
                {p.title}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="Reply Draft">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: 8,
            gap: 8,
          }}
        >
          <label style={{ fontSize: 12, color: "#555" }}>Tone:</label>
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            style={{
              padding: "4px 8px",
              borderRadius: 4,
              border: "1px solid #ddd",
              fontSize: 12,
            }}
          >
            <option>Friendly</option>
            <option>Concise</option>
          </select>
          <div style={{ flex: 1 }} />
          <button className="btn" onClick={regenerate}>
            Regenerate
          </button>
        </div>

        <div
          style={{
            whiteSpace: "pre-wrap",
            minHeight: 80,
            border: "1px solid #ddd",
            background: "#fafafa",
            padding: 8,
            borderRadius: 6,
            fontSize: 13,
            lineHeight: 1.4,
          }}
        >
          {draft ||
            (ticket.loading ? "Loading draft..." : "No draft available")}
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="btn" onClick={copyToClipboard} disabled={!draft}>
            Copy to Clipboard
          </button>
          <button className="btn" onClick={refresh}>
            Refresh Data
          </button>
        </div>
      </Card>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div
      style={{
        background: "#fff",
        padding: 12,
        borderRadius: 8,
        boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
        marginBottom: 12,
      }}
    >
      <h4
        style={{
          margin: "0 0 8px",
          fontSize: 14,
          fontWeight: 600,
          color: "#222",
        }}
      >
        {title}
      </h4>
      {children}
    </div>
  );
}

function Meta({ label, value }) {
  return (
    <div style={{ fontSize: 13, marginBottom: 4 }}>
      {label && <strong>{label}:</strong>} {value}
    </div>
  );
}

function Skeleton({ width = "100%", height = 12 }) {
  return (
    <div
      style={{
        background: "#eee",
        borderRadius: 4,
        height,
        width,
        marginBottom: 6,
      }}
    />
  );
}

function ErrorText({ children }) {
  return (
    <div style={{ color: "#c00", fontSize: 13, marginBottom: 4 }}>
      {children}
    </div>
  );
}

function generateDraft({ ticketSubject, ticketDesc, user, tone = "Friendly" }) {
  const name = user?.name || "Customer";
  const company = user?.company?.name || "your organization";
  const city = user?.address?.city || "";
  const subject = ticketSubject || ticketDesc?.slice(0, 40) || "your message";

  if (tone === "Concise") {
    return `Hi ${name},\nThanks for reaching out about “${subject}”. I looked into your account with ${company}${
      city ? ` in ${city}` : ""
    }. I can: (1) investigate further, (2) escalate to engineering, or (3) schedule a call. Which do you prefer?\n\nThanks.`;
  }

  return `Hi ${name},\n\nThanks for reaching out about “${subject}”. I’ve reviewed your message and the account associated with ${company}${
    city ? ` in ${city}` : ""
  }. Here’s what I can do next:\n\n• Investigate and follow up with details.\n• Escalate to the product team if required.\n\nPlease confirm any extra details (e.g. order id, screenshots) so I can proceed.\n\nBest regards,`;
}
