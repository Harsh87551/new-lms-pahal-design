import pool from "../src/config/db.js";

async function seedEnquiries() {
  const [cnt] = await pool.query("SELECT COUNT(*) as c FROM enquiries");
  if (cnt[0].c === 0) {
    const list = [
      { no: "ENQ-2026-101", name: "Aarav Singhania", contact: "9811223344", email: "aarav.s@gmail.com", city: "New Delhi", state: "Delhi", course: "NIFT (B.Des)", status: "Hot", priority: "High", source: "Website", center: "Hauz Khas" },
      { no: "ENQ-2026-102", name: "Pooja Kashyap", contact: "9822334455", email: "pooja.k@gmail.com", city: "Lucknow", state: "Uttar Pradesh", course: "NID (B.Des)", status: "Warm", priority: "Medium", source: "Walk-in", center: "Lucknow" },
      { no: "ENQ-2026-103", name: "Rohan Deshmukh", contact: "9833445566", email: "rohan.d@gmail.com", city: "Jaipur", state: "Rajasthan", course: "NATA / Architecture", status: "Hot", priority: "High", source: "Google Ads", center: "Jaipur" },
      { no: "ENQ-2026-104", name: "Ishita Bansal", contact: "9844556677", email: "ishita.b@gmail.com", city: "Chandigarh", state: "Punjab", course: "UCEED / CEED", status: "Follow-up", priority: "Medium", source: "Education Fair", center: "Chandigarh" },
      { no: "ENQ-2026-105", name: "Kunal Malvade", contact: "9855667788", email: "kunal.m@gmail.com", city: "Mumbai", state: "Maharashtra", course: "NIFT (M.Des)", status: "Cold", priority: "Low", source: "Social Media", center: "South Extension" },
      { no: "ENQ-2026-106", name: "Ananya Chakraborty", contact: "9866778899", email: "ananya.c@gmail.com", city: "Kolkata", state: "West Bengal", course: "NID Studio Test", status: "Enrolled", priority: "High", source: "Friend Referral", center: "Kolkata" },
      { no: "ENQ-2026-107", name: "Devendra Rathore", contact: "9877889900", email: "dev.r@gmail.com", city: "Bhopal", state: "Madhya Pradesh", course: "NIFT (B.Ftech)", status: "Hot", priority: "High", source: "Website", center: "Preet Vihar" },
      { no: "ENQ-2026-108", name: "Tanvi Shirodkar", contact: "9888990011", email: "tanvi.s@gmail.com", city: "Pune", state: "Maharashtra", course: "Design Portfolio Masterclass", status: "Warm", priority: "Medium", source: "Webinar", center: "Pitampura" }
    ];

    for (const e of list) {
      await pool.query(
        `INSERT INTO enquiries (enquiry_no, name, contact, email, city, state, course, enquiry_status, priority, source, center_name, status, adminid, enquiry_date, followup_date, createdon, sessionid)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, CURDATE() - INTERVAL 2 DAY, CURDATE() + INTERVAL 3 DAY, NOW(), '2026-27')`,
        [e.no, e.name, e.contact, e.email, e.city, e.state, e.course, e.status, e.priority, e.source, e.center]
      );
    }
    console.log("✅ Seeded " + list.length + " enquiries successfully");
  } else {
    console.log("Enquiries already present: " + cnt[0].c);
  }
  process.exit(0);
}

seedEnquiries().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});

