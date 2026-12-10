# HealthGap PH --- Frontend Development Prompt

## 1. Project Overview

Develop the frontend of **HealthGap PH**, a web-based Decision Support
System (DSS) designed to help government officials and Local Government
Units (LGUs) identify underserved communities and prioritize public
healthcare investments.

The initial scope focuses on public primary healthcare accessibility
within one province in the Philippines.

The system should transform population and healthcare facility data into
actionable insights through interactive maps, healthcare gap analysis,
explainable priority rankings, and scenario simulations.

### Development Scope

Develop the frontend first.

-   Use realistic mock data.
-   Do not implement the actual backend or database yet.
-   Do not implement real authentication.
-   Prepare reusable components and TypeScript interfaces for future
    backend integration.
-   Make all major frontend interactions functional.

The result should be a professional, polished, and demonstrable decision
support system.

------------------------------------------------------------------------

## 2. Technology Stack

Use the following technologies:

  Category               Technology
  ---------------------- -------------------------
  Frontend Framework     React
  Programming Language   TypeScript
  Build Tool             Vite
  Styling                Tailwind CSS
  Routing                React Router DOM
  Icons                  Lucide React
  Charts                 Recharts
  Interactive Maps       Leaflet / React Leaflet
  Form Management        React Hook Form
  Validation             Zod
  Data Tables            TanStack Table
  PDF Export             jsPDF or equivalent

Use functional components, React hooks, and strongly typed TypeScript.

Use `.tsx` for React components and `.ts` for utilities, types, and data
files.

------------------------------------------------------------------------

## 3. Design System

Follow this exact color palette throughout the application.

  Role                     Color            Hex
  ------------------------ ---------------- ---------
  Canvas / Background      Cool Off-White   #F8FAFC
  Secondary Background     Soft Slate       #F1F5F9
  Card / Surface           Pure White       #FFFFFF
  Primary Text             Deep Charcoal    #0F172A
  Secondary Text           Slate Gray       #475569
  Primary Brand / Action   Muted Navy       #1E40AF
  Alternative Accent       Deep Teal        #0F766E
  Neutral Borders          Cool Gray        #CBD5E1

### Visual Direction

Create a modern public-sector healthcare analytics platform.

Design characteristics:

-   Clean and minimal interface.
-   Professional government technology aesthetic.
-   White cards against a cool off-white background.
-   Navy blue for primary navigation and actions.
-   Teal for healthcare-related indicators and secondary accents.
-   Subtle borders instead of excessive shadows.
-   Consistent 8--12px border radius.
-   Clear typography and readable data visualizations.
-   Consistent spacing and alignment.
-   Responsive desktop, tablet, and mobile layouts.

Avoid: - Excessive gradients. - Glassmorphism. - Unnecessary
animations. - Oversized typography. - Excessive decorative
illustrations. - Generic hospital management system designs.

The interface should communicate reliability, transparency, and
data-driven decision-making.

------------------------------------------------------------------------

## 4. Application Structure

Create a dashboard layout with a persistent sidebar and top navigation
bar.

### Sidebar Navigation

Include:

1.  Overview
2.  Healthcare Map
3.  Gap Analysis
4.  Priority Ranking
5.  Scenario Planning
6.  Reports
7.  Data Sources

Requirements:

-   HealthGap PH logo and branding.
-   Lucide icons.
-   Active navigation highlighting.
-   Collapsible desktop sidebar.
-   Responsive mobile navigation drawer.
-   Province or geographic scope indicator.
-   Consistent spacing and hover states.

### Top Navigation

Include:

-   Page title.
-   Breadcrumb navigation.
-   Province selector.
-   Notification icon.
-   User profile dropdown.
-   Current date.

Use placeholder interactions for notifications and profile features.

------------------------------------------------------------------------

## 5. Main Application Pages

### A. Overview Dashboard

Create an executive dashboard that summarizes healthcare accessibility.

**Summary KPI Cards**

-   Total Population
-   Total Healthcare Facilities
-   Population Without Nearby Healthcare Access
-   Underserved Communities

Each card should include: - Main statistic. - Descriptive label. -
Supporting information. - Appropriate icon.

**Data Visualizations**

1.  Healthcare Accessibility Distribution
    -   Accessible population.
    -   Underserved population.
    -   Population with limited access.
2.  Healthcare Facility Distribution
    -   Hospitals.
    -   Rural Health Units.
    -   Barangay Health Stations.
    -   Other primary healthcare facilities.
3.  Priority Communities
    -   Display the highest-priority communities.
    -   Show population, facilities, gap score, and priority
        classification.
4.  Recent Insights
    -   Display automatically generated insights based on demonstration
        data.

Use Recharts for all charts.

### B. Healthcare Map

Create an interactive geographic interface using Leaflet.

Features:

-   Display healthcare facility markers.
-   Different marker styles for facility types.
-   Display community boundaries when geographic data is available.
-   Facility type filters.
-   Community search.
-   Map legend.
-   Zoom controls.
-   Interactive facility popups.
-   Selected facility information panel.

When a marker is selected, display:

-   Facility name.
-   Facility type.
-   Community.
-   Available services.
-   Demonstration capacity.
-   Additional information.

Use mock coordinates and clearly label them as demonstration data.

Never represent fabricated facility locations as verified locations.

### C. Gap Analysis

Develop a page that compares healthcare demand against available
resources.

Display:

-   Population per community.
-   Number of healthcare facilities.
-   Facility-to-population ratio.
-   Healthcare accessibility indicators.
-   Identified resource shortages.

Include:

-   Bar charts.
-   Comparison charts.
-   Summary cards.
-   Detailed data tables.

Add filters for:

-   Geographic area.
-   Facility type.
-   Population range.

Provide explanations of how each metric is calculated.

### D. Priority Ranking

Create an explainable ranking system that identifies communities
requiring healthcare investment.

Display a sortable and searchable table containing:

-   Ranking position.
-   Community name.
-   Population.
-   Available facilities.
-   Identified healthcare gap.
-   Priority score.
-   Priority classification.

Priority classifications:

-   Critical
-   High
-   Moderate
-   Low

When a community is selected, display a detailed breakdown:

-   Overall priority score.
-   Individual scoring criteria.
-   Weight assigned to each criterion.
-   Individual criterion contributions.
-   Explanation of why the community received its ranking.

Make the scoring methodology transparent and understandable.

Allow users to adjust scoring weights in a demonstration interface and
recalculate the mock rankings.

Do not present demonstration rankings as official government findings.

### E. Scenario Planning

Build an interactive simulation interface for evaluating potential
healthcare investments.

Allow users to:

-   Select a community.
-   Simulate adding a healthcare facility.
-   Simulate expanding an existing facility.
-   Adjust hypothetical service capacity.
-   Compare baseline and proposed scenarios.

Display:

-   Current healthcare coverage.
-   Estimated coverage after intervention.
-   Population coverage difference.
-   Facility capacity changes.
-   Updated priority score.
-   Summary of expected improvements.

Use frontend-only calculations with mock data.

Clearly label all simulated results as hypothetical estimates.

### F. Reports

Create a report generation and preview interface.

Report categories:

-   Healthcare Gap Assessment.
-   Healthcare Facility Distribution.
-   Priority Community Rankings.
-   Geographic Accessibility.
-   Scenario Comparison.

Include controls for:

-   Report type.
-   Geographic area.
-   Reporting period.
-   Generate report.
-   Preview report.
-   Export PDF.

The report preview should contain:

-   HealthGap PH branding.
-   Report title.
-   Executive summary.
-   Data visualizations.
-   Tables.
-   Key findings.
-   Data sources.
-   Limitations.
-   Recommendations.

Use mock data for the initial implementation.

### G. Data Sources

Create a dataset management and information page.

Include demonstration entries for:

-   Philippine Statistics Authority population data.
-   Department of Health healthcare facility data.
-   Local government geographic information.
-   Healthcare services and facility capacity data.

Each dataset should display:

-   Dataset name.
-   Source organization.
-   Geographic coverage.
-   Last updated date.
-   Data status.
-   Dataset description.

Use clear status indicators:

-   Available.
-   Pending Integration.
-   Requires Validation.

Do not claim that placeholder datasets have been officially connected.

------------------------------------------------------------------------

## 6. Mock Data and TypeScript Architecture

Organize mock data separately from application components.

Recommended project structure:

``` text
src/
├── assets/
├── components/
│   ├── common/
│   ├── layout/
│   ├── dashboard/
│   ├── charts/
│   ├── maps/
│   ├── tables/
│   └── forms/
│
├── pages/
│   ├── Overview.tsx
│   ├── HealthcareMap.tsx
│   ├── GapAnalysis.tsx
│   ├── PriorityRanking.tsx
│   ├── ScenarioPlanning.tsx
│   ├── Reports.tsx
│   └── DataSources.tsx
│
├── data/
│   ├── mockCommunities.ts
│   ├── mockFacilities.ts
│   ├── mockPopulation.ts
│   ├── mockRankings.ts
│   └── mockDatasets.ts
│
├── types/
│   ├── community.ts
│   ├── facility.ts
│   ├── ranking.ts
│   └── dataset.ts
│
├── hooks/
├── layouts/
├── routes/
├── utils/
├── App.tsx
└── main.tsx
```

Use reusable components and strongly typed data models.

Keep business logic separate from presentation components.

Prepare the architecture for future integration with a Python FastAPI
backend and Supabase PostgreSQL/PostGIS database.

------------------------------------------------------------------------

## 7. Functional Requirements

The frontend must be interactive.

Implement:

-   Working sidebar navigation.
-   Functional page routing.
-   Search and filtering.
-   Sortable tables.
-   Pagination where appropriate.
-   Interactive charts and tooltips.
-   Interactive map markers.
-   Facility detail popups.
-   Adjustable priority scoring weights.
-   Dynamic scenario calculations.
-   Report previews.
-   PDF export.
-   Responsive navigation.
-   Loading states.
-   Empty states.
-   Error states where appropriate.

Do not create buttons that have no meaningful functionality.

------------------------------------------------------------------------

## 8. Data Integrity and System Principles

HealthGap PH is a Decision Support System, not a hospital management
system.

Follow these principles:

1.  Never present fabricated statistics as actual healthcare data.
2.  Clearly identify all demonstration data.
3.  Keep calculations transparent and explainable.
4.  Show the criteria behind priority scores.
5.  Distinguish actual measurements from simulated estimates.
6.  Display data sources and limitations.
7.  Do not assume geographic proximity automatically means healthcare
    accessibility.
8.  Avoid unsupported travel-time estimates.
9.  Design components to accept real datasets in the future.
10. Do not generate medical diagnoses or patient-specific treatment
    recommendations.

------------------------------------------------------------------------

## 9. Development Workflow

Develop the application systematically.

**Phase 1 --- Foundation** - Inspect the existing project directory. -
Initialize React + TypeScript + Vite if needed. - Configure Tailwind
CSS. - Install dependencies. - Establish the color palette and design
system. - Build the sidebar and top navigation. - Configure React
Router.

**Phase 2 --- Dashboard** - Develop the Overview page. - Create reusable
KPI cards. - Implement charts and tables. - Connect demonstration data.

**Phase 3 --- Analytical Modules** - Develop Healthcare Map. - Develop
Gap Analysis. - Develop Priority Ranking.

**Phase 4 --- Decision Support Modules** - Develop Scenario Planning. -
Develop Reports. - Develop Data Sources.

**Phase 5 --- Testing and Refinement** - Test every navigation item. -
Test all interactive elements. - Verify calculations. - Fix TypeScript
errors. - Check responsive layouts. - Remove unnecessary dependencies
and duplicated code. - Run the production build.

Do not skip testing between phases.

------------------------------------------------------------------------

## 10. Final Deliverable

Deliver a complete and polished HealthGap PH frontend prototype.

The application should be suitable for:

-   Academic project demonstrations.
-   Project proposal presentations.
-   Stakeholder demonstrations.
-   Future integration with real government datasets.
-   Future backend development.

Prioritize professional UI, clean architecture, maintainable TypeScript,
reliable interactions, transparent data visualization, and explainable
decision support.

**Most Important:** Build the system around this decision-making
workflow:

IDENTIFY HEALTHCARE GAPS → ANALYZE COMMUNITIES → RANK PRIORITIES →
SIMULATE INTERVENTIONS → GENERATE REPORTS.

The result must feel like a genuine government healthcare decision
support platform, not a generic admin dashboard.

Start by inspecting the project directory, then implement the frontend
step by step.
