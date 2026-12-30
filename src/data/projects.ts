// Newest first. `art` is a file in src/components/art, `topics` feed the filter on the Projects page.
export interface Project { title: string; href?: string; art: string; topics: string[]; year?: string; html: string }
export const TOPICS = ['Speech', 'LLMs', 'Vision', 'NLP', 'MLOps', 'Optimization'];
export const projects: Project[] = [
  {
    "title": "Clarilux",
    "href": "https://www.clarilux.ai",
    "art": "Doctor",
    "topics": [
      "Speech",
      "LLMs"
    ],
    "html": "A spoken examiner that helps doctors practice for their oral board exams. I built its voice service and fine-tuned a model for it."
  },
  {
    "title": "Customer success voice agent",
    "art": "Phone",
    "topics": [
      "Speech",
      "LLMs"
    ],
    "html": "A real-time support agent, grounded in user manuals. It says it’s a bot, hands over to a live human, and creates a ticket on Zendesk if necessary."
  },
  {
    "title": "Audio transcription",
    "href": "/transcribe/",
    "art": "Transcription",
    "topics": [
      "Speech"
    ],
    "year": "2026",
    "html": "Drop in a recording and get the words back, with no account. Long audio is split into chunks and transcribed with <span style=\"white-space: nowrap\">Qwen3-ASR-1.7B</span>."
  },
  {
    "title": "Muon vs. AdamW efficiency",
    "art": "TwoPaths",
    "topics": [
      "Optimization"
    ],
    "year": "2025",
    "html": "Experiments comparing the Muon optimizer and AdamW for my MLC Nigeria study session. <a href=\"https://github.com/heisguyy/muon_efficiency\" target=\"_blank\" rel=\"noopener\">GitHub</a>"
  },
  {
    "title": "Vision Transformer from scratch",
    "art": "Patches",
    "topics": [
      "Vision"
    ],
    "year": "2025",
    "html": "PyTorch implementation of the Vision Transformer (ViT) architecture. <a href=\"https://github.com/heisguyy/vit\" target=\"_blank\" rel=\"noopener\">GitHub</a>"
  },
  {
    "title": "RAG benchmark",
    "art": "Shelf",
    "topics": [
      "LLMs"
    ],
    "year": "2024",
    "html": "Implementation of Benchmarking Large Language Models in Retrieval-Augmented Generation (Chen et al., 2023). <a href=\"https://github.com/heisguyy/RAG-Benchmark\" target=\"_blank\" rel=\"noopener\">GitHub</a>"
  },
  {
    "title": "House price prediction system",
    "art": "House",
    "topics": [
      "MLOps"
    ],
    "year": "2022",
    "html": "End-to-end MLOps API predicting house prices across 14 US states. My DataTalks.Club MLOps Zoomcamp capstone, 8th worldwide. <a href=\"https://github.com/heisguyy/mlops-capstone\" target=\"_blank\" rel=\"noopener\">GitHub</a>"
  },
  {
    "title": "Aspect-based sentiment analysis",
    "art": "Jollof",
    "topics": [
      "NLP"
    ],
    "year": "2021",
    "html": "API detecting sentiment toward a specific subject within a sentence."
  },
  {
    "title": "Amazon satellite image classifier",
    "art": "Rainforest",
    "topics": [
      "Vision"
    ],
    "year": "2020",
    "html": "Multi-label classifier predicting atmospheric conditions and land use from satellite imagery. <a href=\"https://github.com/heisguyy/Hamoye\" target=\"_blank\" rel=\"noopener\">GitHub</a>"
  }
];
