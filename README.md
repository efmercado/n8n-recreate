# FlowForge - Workflow Automation Platform

A modern, powerful workflow automation platform similar to n8n, built from scratch with TypeScript, React, and Node.js.

## Features

- **Visual Workflow Editor**: Drag-and-drop interface to build workflows
- **Node-based Architecture**: Connect nodes to create complex automation pipelines
- **Multiple Triggers**: Manual, scheduled (cron), and webhook triggers
- **Built-in Nodes**: HTTP Request, Code (JavaScript), IF conditions, Switch, Merge, Filter, Sort, and more
- **Credential Management**: Secure, encrypted storage for API keys and authentication
- **Real-time Execution**: Live monitoring of workflow executions via WebSocket
- **User Authentication**: JWT-based auth with refresh tokens
- **API Access**: Full REST API with API key authentication
- **Self-hosted**: Complete control over your data and infrastructure

## Tech Stack

### Backend
- Node.js with TypeScript
- Express.js
- Prisma ORM
- PostgreSQL
- Socket.IO for real-time updates
- JWT authentication

### Frontend
- React 18 with TypeScript
- React Flow for visual workflow editor
- TailwindCSS for styling
- React Query for data fetching
- Zustand for state management

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/flowforge.git
cd flowforge
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp packages/backend/.env.example packages/backend/.env
# Edit .env with your configuration
```

4. Set up the database:
```bash
cd packages/backend
npx prisma migrate dev
npx prisma generate
```

5. Start the development servers:
```bash
npm run dev
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001

### Docker Deployment

1. Build and run with Docker Compose:
```bash
docker-compose up -d
```

2. For production with Nginx:
```bash
docker-compose --profile production up -d
```

## Project Structure

```
flowforge/
├── packages/
│   ├── shared/          # Shared types and utilities
│   ├── core/            # Workflow execution engine
│   ├── backend/         # Express API server
│   └── frontend/        # React application
├── docker-compose.yml   # Docker composition
├── Dockerfile          # Multi-stage build
└── nginx.conf          # Nginx configuration
```

## Available Node Types

### Triggers
- **Manual Trigger**: Start workflow manually
- **Schedule Trigger**: Run on a schedule (cron)
- **Webhook Trigger**: Trigger via HTTP webhook

### Actions
- **HTTP Request**: Make HTTP API calls
- **Code**: Execute custom JavaScript
- **Set**: Set or modify data fields

### Flow Control
- **IF**: Conditional branching
- **Switch**: Multi-way branching
- **Merge**: Combine data streams
- **Split In Batches**: Process data in batches

### Transform
- **Filter**: Filter items by condition
- **Sort**: Sort items by field
- **Limit**: Limit number of items
- **Aggregate**: Combine items into one

## API Documentation

### Authentication
```bash
# Register
POST /api/auth/register
{
  "email": "user@example.com",
  "password": "password123"
}

# Login
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "password123"
}
```

### Workflows
```bash
# List workflows
GET /api/workflows

# Create workflow
POST /api/workflows
{
  "name": "My Workflow"
}

# Execute workflow
POST /api/workflows/:id/execute
```

### Using API Keys
```bash
curl -H "X-API-Key: ff_your_api_key" https://your-instance.com/api/workflows
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| DATABASE_URL | PostgreSQL connection string | - |
| JWT_SECRET | Secret for JWT signing | - |
| JWT_REFRESH_SECRET | Secret for refresh tokens | - |
| ENCRYPTION_KEY | 32-char key for credential encryption | - |
| PORT | Backend server port | 3001 |
| FRONTEND_URL | Frontend URL for CORS | http://localhost:3000 |

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see LICENSE file for details.

## Acknowledgments

Inspired by [n8n](https://github.com/n8n-io/n8n), reimagined with a modern tech stack and cleaner architecture.
