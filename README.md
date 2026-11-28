# AWSSAA-Quiz-Cloud

**English** | [日本語](README.ja.md)

A serverless quiz web app for studying for the AWS Certified Solutions Architect – Associate (SAA-C03) exam. It is a personal project to gain hands-on experience deploying to AWS.

> **Status: the AWS environment has been torn down.** The app was deployed to AWS, verified, and then removed on 2026-11-28 to avoid ongoing charges. There is no live demo.

The UI and the questions are in Japanese.

## Screenshots

Dashboard figures are sample data.

| Exam setup | Answer review | Dashboard |
|---|---|---|
| <img src="docs/images/mobile-setup.png" width="240" alt="Exam setup screen on mobile"> | <img src="docs/images/mobile-quiz.png" width="240" alt="Answer review screen on mobile"> | <img src="docs/images/mobile-dashboard.png" width="240" alt="Dashboard on mobile"> |

<img src="docs/images/pc-dashboard.png" width="720" alt="Dashboard on desktop">

## Features

- Practice mode with 38 scenario-based questions, including multiple-response questions
- Filtering by exam domain and task statement; 10, 20, or all questions
- Per-choice reasons and an explanation after each answer
- Answer history saved to DynamoDB
- Dashboard with correct answers by domain
- Responsive layout, light and dark themes

Not implemented: keyword quiz, mock exam, weak-point and review modes.

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| CF["CloudFront<br/>+ Basic auth function"]
  CF -->|"/* (OAC)"| S3[("S3<br/>private bucket")]
  CF -->|"/api/* + secret header"| API["API Gateway<br/>HTTP API"]
  API --> Q["Lambda<br/>questions"]
  API --> A["Lambda<br/>answers"]
  Q --> DQ[("DynamoDB<br/>questions")]
  A --> DA[("DynamoDB<br/>answers")]
```

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, SCSS |
| Backend | Python 3.12 on AWS Lambda, API Gateway (HTTP API) |
| Data | DynamoDB (on-demand) |
| Delivery | S3, CloudFront, CloudFront Functions |

Resources were provisioned with the AWS CLI and the console. Infrastructure as code is not included.

## Design decisions

**Cost** (target: under USD 1 per month)

- No resources billed by the hour: no EC2, RDS, NAT Gateway, or WAF
- Lambda functions run outside a VPC
- API throttling at 2 requests per second (burst 5)
- 7-day log retention and an AWS Budgets alert

**Security**

- Private S3 bucket, readable only through CloudFront (Origin Access Control)
- Basic authentication in CloudFront Functions for both the pages and the API
- Direct calls to API Gateway are rejected: Lambda checks a secret header that CloudFront adds
- One IAM role per function, limited to the actions it needs
- Server-side input validation and server-generated timestamps
- Secrets are kept in `.env`, which is not committed

**Trade-off:** answers are graded in the browser and the API only records the result. This is acceptable for a single-user study tool, but not for a real exam system.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/questions` | List questions (`?domain=secure\|resilient\|performant\|cost`) |
| POST | `/api/answers` | Save one answer |
| GET | `/api/answers/summary` | Totals and correct answers by domain |

## Verification before teardown

| Request | Result |
|---|---|
| No credentials or wrong password | 401 |
| Valid credentials (page, questions, summary) | 200 |
| Invalid answer payload | 400 |
| HTTP | 301 to HTTPS |
| Direct access to S3 or API Gateway | 403 |

## Local development

Requirements: Node.js 22.12 or later, Python 3.10 or later (3.12 was used on Lambda).

```sh
# Backend tests (no AWS account or boto3 needed)
python3 -m unittest discover -s backend/questions -v
python3 -m unittest discover -s backend/answers -v

# Frontend
cd frontend
npm install
npm run lint
npm run build
npm run dev   # http://localhost:5173
```

The app needs the API to load questions. To connect the dev server to a deployed API, copy `.env.example` to `.env` and set `API_URL` and `ORIGIN_SECRET`. Since the AWS environment was removed, you have to deploy your own resources first.

To rebuild `data/questions.json` from the YAML files (requires PyYAML):

```sh
python3 scripts/yaml_to_json.py
```

## Project structure

```
backend/    Lambda functions and unit tests
data/       Questions (YAML source and generated JSON)
docs/       Screenshots and AWS setup notes
frontend/   React app
scripts/    Data conversion script
```

## Documentation

- [AWS setup, verification, and teardown notes](docs/aws-notes.ja.md) (Japanese)
