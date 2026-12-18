# Campus ERP

**A product design case study and working prototype for four university roles**

[![View live website](.github/buttons/website.svg)](https://campus-erp-portfolio.vercel.app)  [![View screens](.github/buttons/screens.svg)](screens)  [![Run locally](.github/buttons/setup.svg)](#local-setup)

The live demo uses read-only sample records. Run the project locally to save changes or upload files.

A student sees 74.6% attendance. A lecturer needs to know which classes still have missing entries. A department head needs to know whether two flagged records represent two students or two courses taken by one student. The same data has to answer three different questions.

Campus ERP explores how a university portal can present those distinctions while keeping the underlying records, academic term and navigation consistent. The fourth workspace gives system administrators visibility into the responsibilities and system checks that support those workflows.

[Faculty](#faculty) · [Head of Department](#head-of-department) · [System Admin](#system-admin) · [Student](#student) · [Tech stack](#implementation-and-scope)

## Where campus portals fail

A portal organised around database modules forces people to reconstruct the relationship between a record and a decision. An attendance percentage can obscure missing entries. A balance can look overdue even when the payment date is still ahead. A request marked pending can conceal the absence of a reviewer.

The design places the most useful qualification beside each figure and provides a path to the relevant record. Each workspace keeps the same search, navigation and term controls, while the content and primary actions change with responsibility. The examples below describe the implemented design and its intended benefits. They are not findings from a usability study.

## Faculty

A lecturer moving between classes needs to identify the correct batch, room and time before opening a register. A course list alone leaves that work to the lecturer.

**Overview / Today** pairs the day's timetable with pending attendance, evaluation work and deadlines. In the CSE example, *Distributed Systems · L401* appears in the schedule and again under **Needs attention**, where **Enter marks** identifies the outstanding task. The attendance workspace offers day and weekly views, register access and corrections. Showing a locked session in its timetable row explains why ordinary entry is unavailable.

![Faculty overview with scheduled classes and course-specific actions](screens/faculty.png)

## Head of Department

A department total can hide the difference between missing data and low attendance. The **Department Overview** separates unentered attendance from records below the 75% reference. The example identifies two course records concerning one student. That distinction matters when deciding whom to contact.

**Assessments & Results** groups marks by stage, from *Not submitted* through *Verified* and *Published*. The table identifies the student, course, submitter and verification time. **My teaching** lets a department head return to their own classes under the same identity.

![Department overview showing assigned reviews, attendance flags and academic progress](screens/hod.png)

## System Admin

An empty approval queue can mean that no work is waiting or that nobody has responsibility for the next step. **System Overview** displays blocked requests and unassigned responsibilities separately. **Assign reviewers** leads to the coverage problem, while the account directory supports lookup by ID, role or department.

**Audit Logs & System Health** separates activity history from technical checks. The administrator can inspect database readability, integrity, revision counts and the latest write before investigating an individual record. Some responsibilities remain unassigned in this four-role demonstration.

![System overview with reviewer coverage, directory search and audit activity](screens/system_admin.png)

## Student

A student deciding whether to register needs the payment deadline and any active hold alongside the balance. **Student overview** shows ₹50,000 outstanding, ₹0 due now and the next due date. A separate registration alert links to **Review fees**. This makes the distinction between a future payment and a current restriction visible.

Attendance appears beside the planning target and the number of unentered sessions. **Check attendance** opens the detail behind the percentage. **Documents** brings receipts, hall tickets, certificates and grade sheets together, with links to the ledger, eligibility and results when further action is needed.

![Student dashboard showing attendance context, payment dates, actions and the daily schedule](screens/student.png)

## Local setup

Use Node.js 24 and npm. The application uses Node's built-in SQLite module and requires a writable project directory.

```sh
git clone https://github.com/nitishyella99/campus-erp-portfolio.git
cd campus-erp-portfolio
npm ci
npm run dev
```

Open [the sign-in screen](http://localhost:3000/login). Select **Faculty · CSE**, **HOD · CSE**, **System Admin** or **Student · 22CS104** under the demo personas. Sign out before changing roles, or open a separate browser profile. The screenshots use the July–December 2026 term and a fixed academic date of 7 December.

For an optimised build, stop the development server and run the following commands.

```sh
npm run build
npm start
```

No environment file, external database or API key is required. SQLite creates local state in `.campus-demo/` on first use. To reset the demonstration, stop the server and rename that directory. Restarting the server also invalidates existing sessions because the signing key is generated in memory.

## Implementation and scope

| Layer | Implementation |
| --- | --- |
| Application | Next.js 16 App Router, React 19 and TypeScript |
| Interface | Tailwind CSS 4, CSS Modules, Inter, Lucide, cmdk and QRCode React |
| Data and sessions | Next.js Route Handlers, Node.js SQLite and signed HTTP-only session cookies |
| Navigation | Shared layouts, role permissions in [navigation.ts](src/config/navigation.ts) and workspace menus in [modules.ts](src/config/modules.ts) |

This edition is a local portfolio demonstration with synthetic records and openly selectable accounts. Shared workflows may refer to reviewers outside the four available roles. Steps requiring those reviewers cannot be completed in this edition. Use sample data only and keep the demo off public networks.
