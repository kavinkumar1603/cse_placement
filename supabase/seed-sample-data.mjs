import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error("Missing NEXT_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const COMPANIES = [
  { name: "Zoho Corporation", industry: "Software / SaaS", website: "https://www.zoho.com" },
  { name: "TCS", industry: "IT Services", website: "https://www.tcs.com" },
  { name: "Infosys", industry: "IT Services", website: "https://www.infosys.com" },
  { name: "Cognizant", industry: "IT Consulting", website: "https://www.cognizant.com" },
  { name: "Freshworks", industry: "Cloud / SaaS", website: "https://www.freshworks.com" },
  { name: "Amazon", industry: "Cloud / E-Commerce", website: "https://www.amazon.jobs" },
  { name: "Accenture", industry: "Consulting", website: "https://www.accenture.com" },
  { name: "HCLTech", industry: "Engineering & IT", website: "https://www.hcltech.com" },
];

const STUDENTS = [
  // Placed (8)
  {
    register_no: "71762405001",
    roll_no: "24CS001",
    name: "Aaravindhan K",
    section: "A",
    gender: "Male",
    dob: "2006-05-14",
    category: "Dream",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543201",
    official_email: "aaravindhan.k2024cse@sece.ac.in",
    personal_email: "aaravindhan.k@gmail.com",
    aspirations: "Product Engineering",
    status: "placed",
    remarks: "Placed in Zoho & Freshworks",
    academics: { tenth: 94.6, tenthBoard: "CBSE", twelfth: 92.4, twelfthBoard: "CBSE", cgpa: 9.18, standing: 0, history: 0 },
    offers: [
      { company: "Zoho Corporation", amount: 8.4, unit: "LPA", raw: "8.4 LPA", role: "Member Technical Staff", date: "2026-09-12", primary: false },
      { company: "Freshworks", amount: 11.5, unit: "LPA", raw: "11.5 LPA", role: "Software Engineer", date: "2026-10-03", primary: true, internship: { duration: "6 Months", start: "2027-01-05", end: "2027-06-30", stipend: "35,000 / month" } },
    ],
  },
  {
    register_no: "71762405002",
    roll_no: "24CS002",
    name: "Bhavya Shree R",
    section: "A",
    gender: "Female",
    dob: "2006-08-22",
    category: "Super Dream",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543202",
    official_email: "bhavyashree.r2024cse@sece.ac.in",
    personal_email: "bhavyashree.r@gmail.com",
    aspirations: "Backend & Cloud Systems",
    status: "placed",
    remarks: "SDE-1 offer at Amazon",
    academics: { tenth: 96.2, tenthBoard: "CBSE", twelfth: 95.0, twelfthBoard: "CBSE", cgpa: 9.45, standing: 0, history: 0 },
    offers: [
      { company: "Amazon", amount: 24.0, unit: "LPA", raw: "24 LPA", role: "SDE-1", date: "2026-10-18", primary: true, internship: { duration: "6 Months", start: "2027-01-12", end: "2027-06-25", stipend: "80,000 / month" } },
    ],
  },
  {
    register_no: "71762405018",
    roll_no: "24CS018",
    name: "Charan Raj M",
    section: "A",
    gender: "Male",
    dob: "2006-03-19",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543203",
    official_email: "charanraj.m2024cse@sece.ac.in",
    personal_email: "charanraj.m@gmail.com",
    aspirations: "Full Stack Development",
    status: "placed",
    remarks: "TCS Digital + Cognizant GenC",
    academics: { tenth: 89.4, tenthBoard: "State Board", twelfth: 87.8, twelfthBoard: "State Board", cgpa: 8.42, standing: 0, history: 0 },
    offers: [
      { company: "TCS", amount: 7.0, unit: "LPA", raw: "7.0 LPA", role: "Systems Engineer - Digital", date: "2026-09-20", primary: true },
      { company: "Cognizant", amount: 4.5, unit: "LPA", raw: "4.5 LPA", role: "Programmer Analyst Trainee", date: "2026-08-28", primary: false },
    ],
  },
  {
    register_no: "71762405065",
    roll_no: "24CS065",
    name: "Divya Dharshini S",
    section: "B",
    gender: "Female",
    dob: "2006-11-04",
    category: "Dream",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543204",
    official_email: "divyadharshini.s2024cse@sece.ac.in",
    personal_email: "divya.s@gmail.com",
    aspirations: "Frontend & UI Engineering",
    status: "placed",
    remarks: "Placed in Zoho Corporation",
    academics: { tenth: 92.8, tenthBoard: "CBSE", twelfth: 90.5, twelfthBoard: "CBSE", cgpa: 8.86, standing: 0, history: 0 },
    offers: [
      { company: "Zoho Corporation", amount: 8.4, unit: "LPA", raw: "8.4 LPA", role: "Member Technical Staff", date: "2026-09-12", primary: true, internship: { duration: "3 Months", start: "2027-02-01", end: "2027-04-30", stipend: "25,000 / month" } },
    ],
  },
  {
    register_no: "71762405072",
    roll_no: "24CS072",
    name: "Eswar Pranav V",
    section: "B",
    gender: "Male",
    dob: "2006-07-30",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543205",
    official_email: "eswarpranav.v2024cse@sece.ac.in",
    personal_email: "eswar.v@gmail.com",
    aspirations: "Data Engineering",
    status: "placed",
    remarks: "Placed in Accenture",
    academics: { tenth: 86.0, tenthBoard: "State Board", twelfth: 84.2, twelfthBoard: "State Board", cgpa: 8.15, standing: 0, history: 1 },
    offers: [
      { company: "Accenture", amount: 6.5, unit: "LPA", raw: "6.5 LPA", role: "Advanced App Engineering Analyst", date: "2026-10-08", primary: true },
    ],
  },
  {
    register_no: "71762405121",
    roll_no: "24CS121",
    name: "Fathima Nisha A",
    section: "C",
    gender: "Female",
    dob: "2006-01-25",
    category: "Core IT",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543206",
    official_email: "fathimanisha.a2024cse@sece.ac.in",
    personal_email: "fathima.a@gmail.com",
    aspirations: "QA & Automation",
    status: "placed",
    remarks: "Placed in Infosys SP",
    academics: { tenth: 91.0, tenthBoard: "CBSE", twelfth: 89.2, twelfthBoard: "CBSE", cgpa: 8.71, standing: 0, history: 0 },
    offers: [
      { company: "Infosys", amount: 9.5, unit: "LPA", raw: "9.5 LPA", role: "Specialist Programmer", date: "2026-10-14", primary: true, internship: { duration: "4 Months", start: "2027-01-18", end: "2027-05-15", stipend: "30,000 / month" } },
    ],
  },
  {
    register_no: "71762405134",
    roll_no: "24CS134",
    name: "Gowtham Krishnan P",
    section: "C",
    gender: "Male",
    dob: "2006-09-09",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543207",
    official_email: "gowthamkrishnan.p2024cse@sece.ac.in",
    personal_email: "gowtham.p@gmail.com",
    aspirations: "DevOps & Cloud",
    status: "placed",
    remarks: "Placed in HCLTech",
    academics: { tenth: 84.5, tenthBoard: "State Board", twelfth: 82.0, twelfthBoard: "State Board", cgpa: 7.92, standing: 0, history: 0 },
    offers: [
      { company: "HCLTech", amount: 4.25, unit: "LPA", raw: "4.25 LPA", role: "Graduate Engineer Trainee", date: "2026-10-21", primary: true },
    ],
  },
  {
    register_no: "71762405182",
    roll_no: "24CS182",
    name: "Harini Sri T",
    section: "D",
    gender: "Female",
    dob: "2006-04-11",
    category: "Dream",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543208",
    official_email: "harinisri.t2024cse@sece.ac.in",
    personal_email: "harini.t@gmail.com",
    aspirations: "Machine Learning",
    status: "placed",
    remarks: "Placed in Freshworks",
    academics: { tenth: 93.4, tenthBoard: "CBSE", twelfth: 91.8, twelfthBoard: "CBSE", cgpa: 9.04, standing: 0, history: 0 },
    offers: [
      { company: "Freshworks", amount: 11.5, unit: "LPA", raw: "11.5 LPA", role: "Software Engineer", date: "2026-10-03", primary: true },
    ],
  },

  // Non-Placed (5)
  {
    register_no: "71762405025",
    roll_no: "24CS025",
    name: "Iniyan Balasubramanian",
    section: "A",
    gender: "Male",
    dob: "2006-06-17",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543209",
    official_email: "iniyan.b2024cse@sece.ac.in",
    personal_email: "iniyan.b@gmail.com",
    aspirations: "Software Development",
    status: "non_placed",
    remarks: "Cleared aptitude; preparing for technical interviews",
    academics: { tenth: 82.0, tenthBoard: "State Board", twelfth: 79.5, twelfthBoard: "State Board", cgpa: 7.45, standing: 0, history: 1 },
    offers: [],
  },
  {
    register_no: "71762405080",
    roll_no: "24CS080",
    name: "Janani Murugan",
    section: "B",
    gender: "Female",
    dob: "2006-12-02",
    category: "Core IT",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543210",
    official_email: "janani.m2024cse@sece.ac.in",
    personal_email: "janani.m@gmail.com",
    aspirations: "Web Development",
    status: "non_placed",
    remarks: "1 standing arrear; scheduled for supplementary exam",
    academics: { tenth: 78.4, tenthBoard: "State Board", twelfth: 75.2, twelfthBoard: "State Board", cgpa: 6.95, standing: 1, history: 2 },
    offers: [],
  },
  {
    register_no: "71762405140",
    roll_no: "24CS140",
    name: "Karthikeyan S",
    section: "C",
    gender: "Male",
    dob: "2006-02-14",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543211",
    official_email: "karthikeyan.s2024cse@sece.ac.in",
    personal_email: "karthik.s@gmail.com",
    aspirations: "Cybersecurity",
    status: "non_placed",
    remarks: "Attending upcoming Cognizant & HCL drives",
    academics: { tenth: 85.2, tenthBoard: "CBSE", twelfth: 81.4, twelfthBoard: "CBSE", cgpa: 7.78, standing: 0, history: 0 },
    offers: [],
  },
  {
    register_no: "71762405190",
    roll_no: "24CS190",
    name: "Lavanya Devi N",
    section: "D",
    gender: "Female",
    dob: "2006-10-08",
    category: "Core IT",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543212",
    official_email: "lavanya.n2024cse@sece.ac.in",
    personal_email: "lavanya.n@gmail.com",
    aspirations: "Data Analytics",
    status: "non_placed",
    remarks: "Shortlisted for Accenture round 2",
    academics: { tenth: 87.6, tenthBoard: "State Board", twelfth: 85.0, twelfthBoard: "State Board", cgpa: 8.05, standing: 0, history: 0 },
    offers: [],
  },
  {
    register_no: "71762405195",
    roll_no: "24CS195",
    name: "Manoj Kumar R",
    section: "D",
    gender: "Male",
    dob: "2006-07-03",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543213",
    official_email: "manojkumar.r2024cse@sece.ac.in",
    personal_email: "manoj.r@gmail.com",
    aspirations: "Backend Development",
    status: "non_placed",
    remarks: "2 standing arrears; attending mock interviews",
    academics: { tenth: 76.0, tenthBoard: "State Board", twelfth: 73.5, twelfthBoard: "State Board", cgpa: 6.62, standing: 2, history: 3 },
    offers: [],
  },

  // Interested (4)
  {
    register_no: "71762405032",
    roll_no: "24CS032",
    name: "Nandhini Velusamy",
    section: "A",
    gender: "Female",
    dob: "2006-05-27",
    category: "Dream",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543214",
    official_email: "nandhini.v2024cse@sece.ac.in",
    personal_email: "nandhini.v@gmail.com",
    aspirations: "Product Companies",
    status: "interested",
    remarks: "Actively practicing DSA for Dream companies",
    academics: { tenth: 90.4, tenthBoard: "CBSE", twelfth: 88.9, twelfthBoard: "CBSE", cgpa: 8.64, standing: 0, history: 0 },
    offers: [],
  },
  {
    register_no: "71762405088",
    roll_no: "24CS088",
    name: "Pradeep Kumar G",
    section: "B",
    gender: "Male",
    dob: "2006-08-15",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543215",
    official_email: "pradeep.g2024cse@sece.ac.in",
    personal_email: "pradeep.g@gmail.com",
    aspirations: "Cloud & DevOps",
    status: "interested",
    remarks: "Registered for upcoming TCS Ninja & Infosys drives",
    academics: { tenth: 83.2, tenthBoard: "State Board", twelfth: 80.6, twelfthBoard: "State Board", cgpa: 7.88, standing: 0, history: 0 },
    offers: [],
  },
  {
    register_no: "71762405148",
    roll_no: "24CS148",
    name: "Ragavi Senthil",
    section: "C",
    gender: "Female",
    dob: "2006-11-19",
    category: "Dream",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543216",
    official_email: "ragavi.s2024cse@sece.ac.in",
    personal_email: "ragavi.s@gmail.com",
    aspirations: "AI & ML Engineering",
    status: "interested",
    remarks: "Completed AWS Cloud Practitioner; awaiting drive",
    academics: { tenth: 91.5, tenthBoard: "CBSE", twelfth: 89.0, twelfthBoard: "CBSE", cgpa: 8.55, standing: 0, history: 0 },
    offers: [],
  },
  {
    register_no: "71762405202",
    roll_no: "24CS202",
    name: "Sanjay Narayanan",
    section: "D",
    gender: "Male",
    dob: "2006-03-28",
    category: "Core IT",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543217",
    official_email: "sanjay.n2024cse@sece.ac.in",
    personal_email: "sanjay.n@gmail.com",
    aspirations: "Mobile App Development",
    status: "interested",
    remarks: "Interested in Flutter / React Native roles",
    academics: { tenth: 84.0, tenthBoard: "State Board", twelfth: 82.5, twelfthBoard: "State Board", cgpa: 7.98, standing: 0, history: 1 },
    offers: [],
  },

  // Not Interested (3)
  {
    register_no: "71762405095",
    roll_no: "24CS095",
    name: "Tarun Vignesh B",
    section: "B",
    gender: "Male",
    dob: "2006-01-12",
    category: "Higher Studies",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543218",
    official_email: "tarunvignesh.b2024cse@sece.ac.in",
    personal_email: "tarun.b@gmail.com",
    aspirations: "MS in Computer Science (USA)",
    status: "not_interested",
    remarks: "Opted out of campus placement for MS abroad (GRE/TOEFL)",
    academics: { tenth: 92.0, tenthBoard: "CBSE", twelfth: 90.2, twelfthBoard: "CBSE", cgpa: 8.91, standing: 0, history: 0 },
    offers: [],
  },
  {
    register_no: "71762405155",
    roll_no: "24CS155",
    name: "Uma Maheswari K",
    section: "C",
    gender: "Female",
    dob: "2006-09-24",
    category: "Higher Studies",
    hosteller_dayscholar: "Hosteller",
    mobile_no: "9876543219",
    official_email: "umamaheswari.k2024cse@sece.ac.in",
    personal_email: "uma.k@gmail.com",
    aspirations: "GATE / M.Tech at IIT",
    status: "not_interested",
    remarks: "Preparing full-time for GATE CS 2028",
    academics: { tenth: 93.8, tenthBoard: "CBSE", twelfth: 92.6, twelfthBoard: "CBSE", cgpa: 9.12, standing: 0, history: 0 },
    offers: [],
  },
  {
    register_no: "71762405210",
    roll_no: "24CS210",
    name: "Vikramaditya S",
    section: "D",
    gender: "Male",
    dob: "2006-04-06",
    category: "Entrepreneurship",
    hosteller_dayscholar: "Day Scholar",
    mobile_no: "9876543220",
    official_email: "vikramaditya.s2024cse@sece.ac.in",
    personal_email: "vikram.s@gmail.com",
    aspirations: "Family Business & SaaS Startup",
    status: "not_interested",
    remarks: "Submitted parent consent letter opting out for family business",
    academics: { tenth: 85.5, tenthBoard: "CBSE", twelfth: 83.4, twelfthBoard: "CBSE", cgpa: 8.02, standing: 0, history: 0 },
    offers: [],
  },
];

async function withRetry(label, fn, attempts = 5) {
  let lastError;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fn();
      if (res?.error) {
        throw new Error(res.error.message);
      }
      return res;
    } catch (err) {
      lastError = err;
      if (i < attempts) {
        await new Promise((r) => setTimeout(r, 1000 * i));
      }
    }
  }
  throw new Error(`${label}: ${lastError?.message ?? lastError}`);
}

async function main() {
  const { data: batch } = await withRetry("Fetch active batch", () =>
    supabase.from("batches").select("id, batch_year").eq("is_active", true).limit(1).single()
  );

  if (!batch) {
    throw new Error("No active batch found");
  }

  const { data: profile } = await withRetry("Fetch actor profile", () =>
    supabase.from("profiles").select("id").limit(1).maybeSingle()
  );

  const actorId = profile?.id ?? null;

  // 1. Batch upsert companies
  const { data: companyRows } = await withRetry("Upsert companies", () =>
    supabase.from("companies").upsert(COMPANIES, { onConflict: "name" }).select("id, name")
  );
  const companyMap = new Map(companyRows.map((c) => [c.name, c.id]));

  // 2. Batch upsert students
  const studentPayloads = STUDENTS.map((s) => ({
    batch_id: batch.id,
    register_no: s.register_no,
    roll_no: s.roll_no,
    name: s.name,
    section: s.section,
    gender: s.gender,
    dob: s.dob,
    category: s.category,
    hosteller_dayscholar: s.hosteller_dayscholar,
    mobile_no: s.mobile_no,
    official_email: s.official_email,
    personal_email: s.personal_email,
    aspirations: s.aspirations,
  }));

  const { data: studentRows } = await withRetry("Upsert students", () =>
    supabase
      .from("students")
      .upsert(studentPayloads, { onConflict: "batch_id,register_no" })
      .select("id, register_no")
  );
  const studentIdByReg = new Map(studentRows.map((r) => [r.register_no, r.id]));

  // 3. Batch upsert student_academics, academic_records, student_status
  const academicsPayloads = [];
  const semRecordsPayloads = [];
  const statusPayloads = [];

  for (const s of STUDENTS) {
    const studentId = studentIdByReg.get(s.register_no);
    const arrearStatus =
      s.academics.standing > 0 ? `${s.academics.standing} Standing` : "No Arrear";

    academicsPayloads.push({
      student_id: studentId,
      tenth_percent: s.academics.tenth,
      tenth_board: s.academics.tenthBoard,
      twelfth_percent: s.academics.twelfth,
      twelfth_board: s.academics.twelfthBoard,
      cgpa: s.academics.cgpa,
      cgpa_semester: 6,
      arrear_status: arrearStatus,
      standing_arrears: s.academics.standing,
      history_of_arrear: s.academics.history,
    });

    for (const sem of [4, 5, 6]) {
      const offset = (sem - 6) * 0.08;
      const semCgpa = Math.min(10, Math.max(5, Number((s.academics.cgpa + offset).toFixed(2))));
      semRecordsPayloads.push({
        student_id: studentId,
        semester: sem,
        cgpa: semCgpa,
        arrear_status: sem === 6 ? arrearStatus : "No Arrear",
        standing_arrears: sem === 6 ? s.academics.standing : 0,
        recorded_by: actorId,
      });
    }

    statusPayloads.push({
      student_id: studentId,
      status: s.status,
      remarks: s.remarks,
      updated_by: actorId,
    });
  }

  await withRetry("Upsert student_academics", () =>
    supabase.from("student_academics").upsert(academicsPayloads, { onConflict: "student_id" })
  );
  await withRetry("Upsert academic_records", () =>
    supabase.from("academic_records").upsert(semRecordsPayloads, { onConflict: "student_id,semester" })
  );
  await withRetry("Upsert student_status", () =>
    supabase.from("student_status").upsert(statusPayloads, { onConflict: "student_id" })
  );

  // 4. Seed placement_offers & internships if none exist for this batch yet
  const { count: existingOfferCount } = await withRetry("Count placement_offers", () =>
    supabase
      .from("placement_offers")
      .select("id", { count: "exact", head: true })
      .eq("batch_id", batch.id)
  );

  if (existingOfferCount === 0) {
    const offerPayloads = [];
    const internshipMeta = [];

    for (const s of STUDENTS) {
      const studentId = studentIdByReg.get(s.register_no);
      for (const offer of s.offers) {
        const companyId = companyMap.get(offer.company);
        offerPayloads.push({
          student_id: studentId,
          company_id: companyId,
          batch_id: batch.id,
          package_amount: offer.amount,
          package_unit: offer.unit,
          package_raw: offer.raw,
          offer_date: offer.date,
          role_title: offer.role,
          is_primary: offer.primary,
          created_by: actorId,
        });
        internshipMeta.push(offer.internship ?? null);
      }
    }

    if (offerPayloads.length > 0) {
      const { data: insertedOffers } = await withRetry("Insert placement_offers", () =>
        supabase.from("placement_offers").insert(offerPayloads).select("id, student_id, company_id")
      );

      const internshipPayloads = [];
      insertedOffers.forEach((row, idx) => {
        const meta = internshipMeta[idx];
        if (meta) {
          internshipPayloads.push({
            student_id: row.student_id,
            company_id: row.company_id,
            offer_id: row.id,
            duration: meta.duration,
            start_date: meta.start,
            end_date: meta.end,
            stipend: meta.stipend,
          });
        }
      });

      if (internshipPayloads.length > 0) {
        await withRetry("Insert internships", () =>
          supabase.from("internships").insert(internshipPayloads)
        );
      }
    }
  }

  // 3. Seed status_history (only if empty)
  const { count: historyCount } = await supabase
    .from("status_history")
    .select("id", { count: "exact", head: true });

  if (historyCount === 0) {
    const historyRows = [
      {
        student_id: studentIdByReg.get("71762405001"),
        previous_status: "non_placed",
        new_status: "placed",
        reason: "Placed in Zoho Corporation & Freshworks",
        changed_by: actorId,
      },
      {
        student_id: studentIdByReg.get("71762405002"),
        previous_status: "interested",
        new_status: "placed",
        reason: "Selected in Amazon SDE-1 drive",
        changed_by: actorId,
      },
      {
        student_id: studentIdByReg.get("71762405095"),
        previous_status: "non_placed",
        new_status: "not_interested",
        reason: "Opted out for MS in Computer Science",
        changed_by: actorId,
      },
    ].filter((r) => r.student_id);

    if (historyRows.length > 0) {
      const { error: histErr } = await supabase.from("status_history").insert(historyRows);
      if (histErr) throw new Error(`Status history insert failed: ${histErr.message}`);
    }
  }

  // 4. Seed import_batches & import_errors (only if empty)
  const { count: importCount } = await supabase
    .from("import_batches")
    .select("id", { count: "exact", head: true });

  if (importCount === 0) {
    const { data: batch1, error: ib1Err } = await supabase
      .from("import_batches")
      .insert({
        batch_id: batch.id,
        file_name: "CSE_2028_Master_Placement_Sheet.xlsx",
        sheets_processed: ["PLACED", "NON PLACED", "NOT INTERESTED", "CGPA"],
        total_rows: 22,
        success_rows: 20,
        error_rows: 2,
        status: "partial",
        imported_by: actorId,
      })
      .select("id")
      .single();
    if (ib1Err) throw new Error(`Import batch 1 failed: ${ib1Err.message}`);

    const { error: ieErr } = await supabase.from("import_errors").insert([
      {
        import_batch_id: batch1.id,
        sheet_name: "PLACED",
        row_number: 14,
        identifier: "71762405999",
        error_message: "Invalid section 'E': expected A, B, C, or D",
        raw_data: { register_no: "71762405999", name: "Sample Invalid Row", section: "E" },
      },
      {
        import_batch_id: batch1.id,
        sheet_name: "CGPA",
        row_number: 19,
        identifier: "71762405888",
        error_message: "CGPA value 10.45 exceeds maximum allowed value (10.00)",
        raw_data: { register_no: "71762405888", cgpa: "10.45" },
      },
    ]);
    if (ieErr) throw new Error(`Import errors insert failed: ${ieErr.message}`);

    const { error: ib2Err } = await supabase.from("import_batches").insert({
      batch_id: batch.id,
      file_name: "CSE_2028_Placed_Round2.xlsx",
      sheets_processed: ["PLACED"],
      total_rows: 8,
      success_rows: 8,
      error_rows: 0,
      status: "completed",
      imported_by: actorId,
    });
    if (ib2Err) throw new Error(`Import batch 2 failed: ${ib2Err.message}`);
  }

  // 5. Seed audit_logs (only if empty)
  const { count: auditCount } = await supabase
    .from("audit_logs")
    .select("id", { count: "exact", head: true });

  if (auditCount === 0) {
    const { error: auditErr } = await supabase.from("audit_logs").insert([
      {
        actor_id: actorId,
        action: "IMPORT_WORKBOOK",
        entity_type: "import_batch",
        entity_id: "CSE_2028_Master_Placement_Sheet.xlsx",
        details: { batch_year: batch.batch_year, success_rows: 20, error_rows: 2 },
      },
      {
        actor_id: actorId,
        action: "OFFER_CREATED",
        entity_type: "placement_offer",
        entity_id: "71762405002",
        details: { company: "Amazon", package: "24 LPA", role: "SDE-1" },
      },
      {
        actor_id: actorId,
        action: "STATUS_UPDATED",
        entity_type: "student_status",
        entity_id: "71762405095",
        details: { previous_status: "non_placed", new_status: "not_interested", reason: "MS Abroad" },
      },
      {
        actor_id: actorId,
        action: "ACADEMICS_UPDATED",
        entity_type: "student_academics",
        entity_id: "batch-2028",
        details: { semester: 6, students_updated: 20 },
      },
      {
        actor_id: actorId,
        action: "SEED_SAMPLE_DATA",
        entity_type: "batch",
        entity_id: batch.id,
        details: { students: STUDENTS.length, companies: COMPANIES.length },
      },
    ]);
    if (auditErr) throw new Error(`Audit logs insert failed: ${auditErr.message}`);
  }

  console.log("Sample data seeded successfully:", {
    batchYear: batch.batch_year,
    companies: COMPANIES.length,
    students: STUDENTS.length,
  });
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
