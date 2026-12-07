# InsightHub

Full-stack analytics and insight platform built with **React + Vite** (frontend) and **Python + FastAPI** (backend).

## Project Structure

```text
F:\Python-demo
├── frontend/                  # React + Vite + Tailwind CSS application
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── hooks/             # Custom React hooks
│   │   ├── pages/             # Route page components
│   │   ├── services/          # Axios API client configuration
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/                   # Python + FastAPI application
│   ├── app/
│   │   ├── api/               # API routers (health, etc.)
│   │   ├── core/              # Settings and configuration
│   │   ├── models/            # Data models and schemas
│   │   ├── services/          # Analytics / ML services
│   │   └── main.py            # FastAPI entrypoint
│   └── requirements.txt
├── .gitignore
└── README.md
```

## Tech Stack

### Frontend
- React
- React Router (`react-router-dom`)
- Tailwind CSS (`tailwindcss`, `@tailwindcss/vite`)
- Recharts (`recharts`)
- Axios (`axios`)
- Lucide React (`lucide-react`)

### Backend
- FastAPI (`fastapi`)
- Uvicorn (`uvicorn[standard]`)
- Pandas (`pandas`)
- NumPy (`numpy`)
- Scikit-learn (`scikit-learn`)
- OpenPyXL (`openpyxl`)
- Python Multipart (`python-multipart`)

## Getting Started

### 1. Backend Setup & Run

```powershell
cd F:\Python-demo\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API Root: `http://127.0.0.1:8000/`
- Health Check: `http://127.0.0.1:8000/api/health`
- Interactive Docs (Swagger): `http://127.0.0.1:8000/docs`

### 2. Frontend Setup & Run

```powershell
cd F:\Python-demo\frontend
npm install
npm run dev
```

- Frontend Dev Server: `http://localhost:5173`
