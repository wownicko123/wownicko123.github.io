/* Written by papers/build.py. Edit papers/src instead. */
window.PAPERS = {
 "note": "An AI assistant chooses each paper, reads it in full and writes the explainer. Check the original paper before relying on a figure.",
 "topics": [
  {
   "id": "retrieval",
   "title": "RAG and retrieval",
   "text": "Embeddings, reranking, indexing and finding the right evidence."
  },
  {
   "id": "agents",
   "title": "Agents and orchestration",
   "text": "Tool use, memory, planning and teams of agents."
  },
  {
   "id": "fine-tuning",
   "title": "Fine-tuning and training",
   "text": "Adapting models, post-training and reinforcement learning."
  },
  {
   "id": "evaluation",
   "title": "Evaluation",
   "text": "Measuring models, retrieval and agents properly."
  },
  {
   "id": "optimisation",
   "title": "Optimisation and efficiency",
   "text": "Faster, smaller and cheaper: inference, quantisation and serving."
  },
  {
   "id": "time-series",
   "title": "Time series",
   "text": "Forecasting models, including foundation models."
  },
  {
   "id": "classification",
   "title": "Classification and tabular",
   "text": "New classifiers, calibration, imbalance and tabular foundation models."
  },
  {
   "id": "generative",
   "title": "Diffusion and generative models",
   "text": "Diffusion, flow matching and other ways to generate."
  },
  {
   "id": "architectures",
   "title": "Model architectures",
   "text": "New building blocks for neural networks."
  },
  {
   "id": "data-science",
   "title": "Causal inference and data science",
   "text": "Cause and effect, uncertainty, experiments and synthetic data."
  }
 ],
 "papers": [
  {
   "slug": "2027-01-02-cachesplice",
   "date": "2027-01-02",
   "title": "CacheSplice",
   "paper_title": "CacheSplice: An Efficient Self-Speculative System for Long-Context Large Language Model Inference",
   "authors": [
    "Cunyang Wei",
    "Prajwal Singhania",
    "Abhinav Bhatele",
    "Yafan Huang"
   ],
   "headline": "AI can serve more long documents per GPU by drafting from rough notes, then checking",
   "summary": "Keeping only a rough version of a model's working memory on the GPU let five 128K-token requests run where one fitted before, for 3.3 times the total output with accuracy held.",
   "topic": "optimisation",
   "arxiv": "2612.45583",
   "minutes": 10
  },
  {
   "slug": "2027-01-01-gainrank",
   "date": "2027-01-01",
   "title": "GainRank",
   "paper_title": "GainRank: Marginal-Gain Reranking for Deep-Research Agents",
   "authors": [
    "Haodong Chen",
    "Shuai Wang",
    "Shengyao Zhuang",
    "Guido Zuccon",
    "Teerapong Leelanupab"
   ],
   "headline": "Search agents do better when the reranker knows what they have already read",
   "summary": "A 0.6B reranker that scores what a page would add, not just how well it matches, lifted a research agent from 41.7% to 58.8% on hard questions.",
   "topic": "retrieval",
   "arxiv": "2612.49492",
   "minutes": 11
  },
  {
   "slug": "2027-01-01-causalmix",
   "date": "2027-01-01",
   "title": "CausalMix",
   "paper_title": "CausalMix: Benchmarking Hybrid Causal Discovery with Language Models",
   "authors": [
    "Yuen Chen",
    "Hari Sundaram",
    "Han Zhao"
   ],
   "headline": "Good column names help AI find causes, until the world changes",
   "summary": "Seven language models were asked to draw cause-and-effect graphs. The best beat classical methods on small problems, then found only about half the new causes once the system was rewired.",
   "topic": "data-science",
   "arxiv": "2612.47348",
   "minutes": 9
  }
 ]
};
