import React, { useEffect, useMemo, useState } from "react";
import { Send, Search, MessageCircle, Bell } from "lucide-react";
import toast from "react-hot-toast";

export default function MessagesPage() {
  const [conversations, setConversations] = useState([]);
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [unreadCounts, setUnreadCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const user = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  }, []);

  const loadConversations = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("http://localhost:5000/api/messages/conversations", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setConversations(Array.isArray(data) ? data : []);
      const counts = {};
      (Array.isArray(data) ? data : []).forEach((c) => {
        counts[c.RequestID] = Number(c.unreadCount || 0);
      });
      setUnreadCounts(counts);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (requestId) => {
    const token = localStorage.getItem("token");
    const res = await fetch(`http://localhost:5000/api/messages/${requestId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load messages");
    setMessages(Array.isArray(data.messages) ? data.messages : []);
    await fetch(`http://localhost:5000/api/messages/${requestId}/read`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {});
    setUnreadCounts((prev) => ({ ...prev, [requestId]: 0 }));
  };

  useEffect(() => { loadConversations(); }, []);

  useEffect(() => {
    if (selectedRequestId) {
      loadMessages(selectedRequestId).catch((e) => toast.error(e.message));
    }
  }, [selectedRequestId]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (selectedRequestId) loadMessages(selectedRequestId).catch(() => {});
      loadConversations().catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [selectedRequestId]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedRequestId) return;
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("http://localhost:5000/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ requestId: selectedRequestId, content: newMessage })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to send");
      setNewMessage("");
      await loadMessages(selectedRequestId);
      toast.success("Message sent");
    } catch (error) {
      toast.error(error.message);
    }
  };

  const filteredConvos = conversations.filter((c) => {
    const term = search.toLowerCase();
    return (
      String(c.ReferenceNo || "").toLowerCase().includes(term) ||
      String(c.DocumentType || "").toLowerCase().includes(term) ||
      String(c.ResidentName || "").toLowerCase().includes(term)
    );
  });

  if (loading) return <div className="page">Loading messages...</div>;

  return (
    <div style={{display:"grid",gridTemplateColumns:"320px 1fr",minHeight:"calc(100vh - 72px)",background:"#fff"}}>
      <aside style={{borderRight:"1px solid var(--border)",background:"#fff",display:"flex",flexDirection:"column"}}>
        <div style={{padding:18,borderBottom:"1px solid var(--border)"}}>
          <h2 style={{display:"flex",alignItems:"center",gap:8,fontSize:22}}><MessageCircle size={20}/> Messages</h2>
          <div style={{position:"relative",marginTop:12}}>
            <Search size={16} style={{position:"absolute",left:12,top:12,color:"var(--muted)"}} />
            <input placeholder="Search conversations..." value={search} onChange={(e) => setSearch(e.target.value)} style={{paddingLeft:36}} />
          </div>
        </div>
        <div style={{overflow:"auto"}}>
          {filteredConvos.length === 0 ? (
            <div style={{padding:18,color:"var(--muted)",textAlign:"center"}}>
              <Bell size={28} style={{margin:"12px auto"}} />
              <p>No conversations yet.</p>
            </div>
          ) : filteredConvos.map((conv) => (
            <button
              key={conv.RequestID}
              onClick={() => setSelectedRequestId(conv.RequestID)}
              style={{
                width:"100%",
                textAlign:"left",
                padding:16,
                borderBottom:"1px solid var(--border)",
                background: selectedRequestId === conv.RequestID ? "#eff6ff" : "#fff"
              }}
            >
              <div style={{display:"flex",justifyContent:"space-between",gap:12}}>
                <div>
                  <div style={{fontWeight:700}}>{conv.DocumentType}</div>
                  <div style={{fontSize:12,color:"var(--muted)"}}>{conv.ReferenceNo}</div>
                  <div style={{fontSize:12,color:"var(--muted)"}}>{conv.ResidentName}</div>
                </div>
                {Number(unreadCounts[conv.RequestID] || 0) > 0 && (
                  <span className="badge" style={{background:"var(--danger)",color:"#fff"}}>{unreadCounts[conv.RequestID]}</span>
                )}
              </div>
            </button>
          ))}
        </div>
      </aside>

      <main style={{display:"flex",flexDirection:"column",background:"#f8fafc"}}>
        {selectedRequestId ? (
          <>
            <div style={{padding:18,borderBottom:"1px solid var(--border)",background:"#fff"}}>
              <h2>{conversations.find((c) => c.RequestID === selectedRequestId)?.DocumentType || "Conversation"}</h2>
              <p style={{color:"var(--muted)"}}>Request #{selectedRequestId}</p>
            </div>

            <div style={{flex:1,overflow:"auto",padding:18,display:"grid",gap:12}}>
              {messages.length === 0 ? (
                <div style={{color:"var(--muted)",textAlign:"center",padding:40}}>No messages yet.</div>
              ) : messages.map((msg) => {
                const isMine = String(msg.SenderRole || "").toLowerCase() === String(user?.role || "").toLowerCase();
                return (
                  <div key={msg.MessageID} style={{display:"flex",justifyContent:isMine ? "flex-end" : "flex-start"}}>
                    <div style={{maxWidth:560,background:isMine ? "#2563eb" : "#fff",color:isMine ? "#fff" : "var(--text)",border:"1px solid var(--border)",borderRadius:18,padding:14,boxShadow:"var(--shadow)"}}>
                      <div style={{fontSize:12,opacity:.8,marginBottom:6}}>{msg.Sender}</div>
                      <div>{msg.Body}</div>
                      <div style={{fontSize:12,opacity:.7,marginTop:6}}>{new Date(msg.Timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={sendMessage} style={{padding:16,borderTop:"1px solid var(--border)",background:"#fff",display:"flex",gap:10}}>
              <input value={newMessage} onChange={(e) => setNewMessage(e.target.value)} placeholder="Type a reply..." />
              <button className="btn btn-primary" type="submit"><Send size={16}/> Send</button>
            </form>
          </>
        ) : (
          <div style={{display:"grid",placeItems:"center",height:"100%",color:"var(--muted)"}}>
            <div style={{textAlign:"center"}}>
              <MessageCircle size={42} style={{margin:"0 auto 10px"}} />
              <p>Select a conversation to start messaging.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
