import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import Footer from "../components/Footer";

export default function Homepage() {
  return (
    <>
      <Navbar />
      <Hero />
      <main className="container" style={{padding:"28px 0 0"}}>
        <section id="about" className="card" style={{padding:24,marginBottom:18}}>
          <h2 style={{marginBottom:8}}>About the portal</h2>
          <p style={{color:"var(--muted)"}}>A clean barangay portal for residents, staff, and admins with secure access, request tracking, and certificate issuance.</p>
        </section>
        <section id="services" className="grid-3" style={{marginBottom:18}}>
          {["Document Requests","Announcements","Messaging"].map((item) => (
            <div key={item} className="card" style={{padding:24}}>
              <h3 style={{marginBottom:8}}>{item}</h3>
              <p style={{color:"var(--muted)"}}>Modern, role-aware access to barangay services and information.</p>
            </div>
          ))}
        </section>
        <section id="contact" className="card" style={{padding:24}}>
          <h2 style={{marginBottom:8}}>Need assistance?</h2>
          <p style={{color:"var(--muted)"}}>Contact the barangay office for help with registration, requests, and approvals.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
