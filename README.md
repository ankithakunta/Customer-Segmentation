# SegmentIQ — Customer Intelligence Platform

A fully interactive, browser-based customer segmentation application built with vanilla JavaScript, Chart.js, and PapaParse. No backend or installation required.

---

## Features

### Data Loading
- **Generate Sample Data** — instantly creates 300 realistic synthetic customers with spend, frequency, recency, and age distributions
- **Upload CSV** — drag-and-drop or browse your own `.csv` file
- **Data Preview** — tabular view of the first 50 rows

### Clustering Algorithms (all run in-browser)
| Algorithm | Description |
|---|---|
| **K-Means** | Classic centroid-based clustering; fast, great for spherical clusters |
| **Hierarchical** | Agglomerative bottom-up clustering using single linkage |
| **DBSCAN** | Density-based; handles irregular shapes and noise |

### Configuration
- Choose number of clusters (k = 2–8)
- Select features: Spend, Frequency, Recency, Age
- Normalization: Min-Max, Z-Score, or None
- **Elbow Curve** to determine optimal k

### Visualizations
- **Scatter Plot** — any two axes, colored by segment
- **Doughnut Chart** — segment size distribution
- **Bar Chart** — average spend per segment
- **Age Histogram** — customer age distribution
- **Radar Chart** — multi-dimensional segment profiles
- **Elbow Curve** — WCSS vs k for optimal cluster selection

### Segment Cards
Each segment shows:
- Name and archetype (Champions, Loyal, At-Risk, etc.)
- Customer count and percentage
- Average spend, frequency, age, recency
- Share bar
- Strategic description

### Insights
- Auto-generated actionable insights per segment
- Win-back, upsell, VIP, and personalization recommendations

---

## Getting Started

1. Open `index.html` in any modern browser (Chrome, Firefox, Edge)
2. The app auto-generates 300 sample customers on launch
3. Click **▶ Run Clustering** in the top bar → goes to Clustering Config
4. Adjust algorithm and parameters → click **▶ Run Clustering**
5. View **Segments** and **Insights** tabs

---

## CSV Format

Your CSV should include these columns (additional columns are ignored):

| Column | Type | Required |
|---|---|---|
| `customer_id` | string | No |
| `age` | number | **Yes** |
| `spend` | number | **Yes** |
| `frequency` | number | **Yes** |
| `recency` | number | **Yes** |
| `gender` | string | No |
| `region` | string | No |
| `category` | string | No |

A sample file is provided in `data/sample_customers.csv`.

---

## Tech Stack

| Library | Version | Purpose |
|---|---|---|
| Chart.js | 4.4.1 | All charts and visualizations |
| PapaParse | 5.4.1 | CSV parsing |
| Vanilla JS | ES6+ | All app logic |
| Google Fonts | Syne + Space Mono | Typography |

---

## Project Structure

```
customer-segmentation/
├── index.html          # App entry point
├── css/
│   └── style.css       # All styles + theming
├── js/
│   ├── data.js         # Data generation, parsing, validation
│   ├── clustering.js   # K-Means, Hierarchical, DBSCAN, Elbow
│   ├── charts.js       # Chart.js rendering wrappers
│   └── app.js          # UI controller, navigation, state
└── data/
    └── sample_customers.csv
```

---

## Notes

- Hierarchical clustering is limited to 200 rows in-browser due to O(n³) complexity
- DBSCAN epsilon is scaled 0–0.5 (normalized feature space)
- All clustering runs client-side — no data leaves your browser
