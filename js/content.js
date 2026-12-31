/*
  Main page copy lives in this file. Interactive lab labels and explanations
  live with their corresponding modules in site/js/.

  Project pages are listed under `projects`. To add one, copy a block,
  give it a new `id` (letters, digits and hyphens only) and it will
  appear on the Projects page at #project-<id>.

  `demo` picks the interactive panel on a project page:
    "forecast" | "scenario" | "optimiser" | "scorecard" | "flow" | null
*/
window.SITE = {
  person: {
    name: "Nick Gardner",
    firstName: "Nick",
    lastName: "Gardner",
    role: "Data Science Manager at Arm and AI enthusiast",
    location: "Cambridge, UK",
    linkedin: "https://www.linkedin.com/in/nick-drew-gardner/",
    statement:
      "I manage data science at Arm, building the AI systems and forecasting models that help its leaders see further ahead."
  },

  facts: [
    { label: "Now", value: "Data Science Manager, Arm" },
    { label: "At Arm since", value: "2015" },
    { label: "Working with data since", value: "2010" },
    { label: "Studied", value: "MSc Data Science, First Class" }
  ],

  focus: [
    {
      title: "AI systems",
      text: "Large language models and machine learning, put to work on real business questions.",
      project: "ai-systems"
    },
    {
      title: "Forecasting",
      text: "Models that give leadership an earlier, clearer view of where the business is heading.",
      project: "forecasting"
    },
    {
      title: "Decisions under uncertainty",
      text: "Assumptions turned into a range of outcomes, so options can be compared before anything is committed.",
      project: "scenarios"
    }
  ],

  writing: {
  "profile": "https://medium.com/@nickgardner_68929",
  "intro": "I write about the technical work and the organisational decisions that turn data science into something useful. These selected articles connect the experiments here to the wider practice.",
  "articles": [
    {
      "title": "The Transformational Benefits of Machine Learning in Cloud Environments",
      "date": "7 May 2024",
      "topic": "Delivering ML",
      "text": "Cloud infrastructure, collaboration and the practicalities of delivering machine learning.",
      "url": "https://medium.com/@nickgardner_68929/the-transformational-benefits-of-machine-learning-in-cloud-environments-5fe93c61f389"
    },
    {
      "title": "Hyperparameter Optimisation Techniques in Python: A Practical Guide",
      "date": "22 May 2023",
      "topic": "Model development",
      "text": "Exploring the choices involved in tuning a model.",
      "url": "https://medium.com/@nickgardner_68929/hyperparameter-optimization-techniques-in-python-a-practical-guide-fd9be53cb8dc"
    },
    {
      "title": "Navigating the Political Landscape: Data Science in the Organisational Context",
      "date": "21 May 2023",
      "topic": "Leading data science",
      "text": "Stakeholders, communication and the organisational context around a data team.",
      "url": "https://medium.com/@nickgardner_68929/navigating-the-political-landscape-data-science-in-the-organizational-context-3b5172eb792a"
    }
  ]
},

  about: {
    lede:
      "Analyst, data engineer, data scientist, manager. Most of that path has been at Arm.",
    paragraphs: [
      "I'm a Data Science Manager at Arm in Cambridge. My team builds the AI systems and forecasting models the business uses to look ahead and weigh its options.",
      "I joined Arm's project management office in 2015, moved into data engineering and analytics in 2017, became a Senior Data Scientist in 2019 with business forecasting as my main focus, and have managed data science since 2022. Before Arm I spent five years as an analyst in food manufacturing, confectionery, book wholesale and insurance.",
      "My rule for choosing a method is short. Use whichever tool delivers the most business value in the least time with the least complexity. That might be simple statistics, exploratory analysis, statistical modelling or machine learning. It has to be accurate and it has to be sustainable. Complex machine learning comes in when the problem needs it.",
      "I studied alongside work the whole way through: a first-class BSc in data science with the Open University, a first-class MSc in Data Science at City, University of London, and a postgraduate programme in data science."
    ],
    glance: [
      { label: "Role", value: "Data Science Manager" },
      { label: "Company", value: "Arm" },
      { label: "Based in", value: "Cambridge, UK" },
      { label: "Focus", value: "AI systems, forecasting, machine learning" }
    ],
    languages: ["Python", "SQL", "Scala"],
    toolkit: [
      { group: "Statistics and forecasting", items: ["Statistical modelling", "Hypothesis testing", "Regression", "Time series analysis", "ARIMA and exponential smoothing", "Prophet", "Multivariate time series and VAR", "Scenario and sensitivity analysis", "Experiment design", "Optimisation"] },
      { group: "Machine learning", items: ["Predictive modelling", "Gradient boosting (XGBoost)", "Random forests", "Feature engineering", "Walk-forward validation", "Cross-validation", "Hyperparameter optimisation (Optuna)", "Ensemble learning", "Imbalanced classification", "Model explainability"] },
      { group: "Deep learning", items: ["Keras", "PyTorch", "LSTM networks", "Convolutional networks", "Temporal convolutional networks", "Transformers and attention", "Diffusion models", "Computer vision"] },
      { group: "Generative AI", items: ["Large language models", "Prompt design", "Retrieval-augmented generation", "Fine-tuning", "Agents and tool use", "LLM evaluation", "Vector and keyword search"] },
      { group: "Data engineering", items: ["Spark", "Data pipelines", "Data modelling", "Data warehousing", "Workflow scheduling", "Data quality testing", "Cloud platforms"] },
      { group: "MLOps and delivery", items: ["Git", "CI/CD (Jenkins, GitHub Actions)", "Docker", "FastAPI", "Experiment tracking", "Model registry", "Monitoring and drift detection", "Automated testing"] },
      { group: "Visualisation and BI", items: ["Plotly", "Dashboards", "KPI design", "Balanced scorecard", "QlikView", "Data storytelling"] },
      { group: "Leading people", items: ["Team management", "Hiring", "Coaching and mentoring", "Performance and development", "Change management", "Agile delivery", "Project and programme management"] },
      { group: "Strategy and governance", items: ["Data and AI strategy", "Roadmaps and prioritisation", "Stakeholder management", "Executive communication", "Business cases and value tracking", "Data governance", "Responsible AI", "Budget and vendor management"] }
    ]
  },


  /*
    Skill cards. Clicking a skill on the About page opens its entry here:
    what it is, a mini example, and optionally a page on this site that shows it.
    Examples are illustrations of the skill, written to be read in ten seconds.
  */
  skillNotes: {
    "Python": { what: "The working language of data science: analysis, modelling, pipelines and services in one place.", example: "errors = forecasts - actuals\nrmse = np.sqrt(np.mean(errors ** 2))", see: "project-bakeoff" },
    "SQL": { what: "The language for asking questions of data where it lives, before anything is exported.", example: "SELECT region, SUM(revenue) AS revenue\nFROM sales\nWHERE order_date >= '2024-01-01'\nGROUP BY region\nORDER BY revenue DESC;" },
    "Scala": { what: "A typed language on the JVM, and the native language of Spark for large data pipelines.", example: "val daily = events\n  .groupBy($\"day\")\n  .agg(count(\"*\").as(\"events\"))", see: "project-pipelines" },

    "Statistical modelling": { what: "Describing data with an explicit model of how it was generated, so that uncertainty can be stated as well as an estimate.", example: "Monthly demand = level + trend + seasonal pattern + noise.\nFit it, then report the forecast with a range.", see: "project-forecasting" },
    "Hypothesis testing": { what: "Asking whether a difference is larger than chance alone would produce.", example: "Is the new model really better than the naive forecast?\nA Diebold-Mariano test on the forecast errors gave p = 0.14: not proven.", see: "project-bakeoff" },
    "Regression": { what: "Estimating how an outcome moves with one or more inputs, holding the others fixed.", example: "Change in unemployment = 1.2 - 0.38 x GDP growth\nOne point more growth goes with 0.38 points less unemployment.", see: "project-macro" },
    "Time series analysis": { what: "Working with data where order matters: trend, seasonality, autocorrelation and structural breaks.", example: "Decompose a series into trend, seasonal and remainder,\nthen check the remainder for leftover autocorrelation.", see: "project-validation" },
    "ARIMA and exponential smoothing": { what: "The two classic families of statistical forecasting models. Still the benchmark to beat on a single series.", example: "ARIMA(4, 1, 2) with drift had the lowest test error\nof ten models on US industrial production.", see: "project-bakeoff" },
    "Prophet": { what: "A forecasting library that fits a flexible trend plus seasonal and holiday effects. Strong on seasonal business data, weak when the latest value carries the signal.", example: "m = Prophet(changepoint_prior_scale=0.01)\nm.fit(df)\nforecast = m.predict(m.make_future_dataframe(12, freq=\"MS\"))", see: "project-bakeoff" },
    "Multivariate time series and VAR": { what: "Models of how several series move together over time, used to trace the effect of a shock through a system.", example: "A four-variable VAR of growth, inflation, unemployment and rates,\nthen the response of each to a surprise rise in rates.", see: "project-macro" },
    "Scenario and sensitivity analysis": { what: "Running a model under different assumptions to see which ones move the answer.", example: "Base case, downside and upside for market growth,\nthen rank the inputs by how far each shifts year-five revenue.", see: "project-scenarios" },
    "Experiment design": { what: "Planning a test so that its result can be trusted: what to randomise, how many to sample, what to measure.", example: "Before an A/B test: minimum detectable effect 2%,\npower 80%, so 3,900 users per arm." },
    "Optimisation": { what: "Finding the best decision under constraints, once the trade-off has been written down.", example: "Profit = (price - cost) x demand(price).\nSolve for the price where profit peaks.", see: "project-margin" },

    "Predictive modelling": { what: "Learning a mapping from inputs to an outcome on past data, and proving it holds on data the model has not seen.", example: "Train on 1947 to 1979, tune on the 1980s,\nreport the error on 1990 to 2004 once.", see: "project-validation" },
    "Gradient boosting (XGBoost)": { what: "Many small decision trees, each one correcting the errors of the ones before it. Usually the strongest method on tabular data.", example: "model = xgb.XGBRegressor(n_estimators=300, max_depth=3,\n                         learning_rate=0.05)\nmodel.fit(X_train, y_train)" },
    "Random forests": { what: "An average of many decision trees, each grown on a random sample of rows and columns. Robust and hard to overfit.", example: "rf = RandomForestRegressor(n_estimators=500, min_samples_leaf=5)\nrf.fit(X_train, y_train)\nrf.feature_importances_" },
    "Feature engineering": { what: "Turning raw data into inputs a model can learn from. Often worth more than a change of algorithm.", example: "From a price series: 1, 3 and 12-month momentum,\none-week reversal, and volatility now against its 60-day norm.", see: "agent" },
    "Walk-forward validation": { what: "Testing a forecasting model the way it will be used: fit on the past, forecast the next step, move forward, repeat.", example: "57 forecast dates, each using only data available at the time.\nThe shuffled alternative understated the error by up to 42%.", see: "project-validation" },
    "Cross-validation": { what: "Splitting data into folds so every row is used for testing exactly once. Right for independent rows, wrong for time series unless the folds respect time.", example: "scores = cross_val_score(model, X, y, cv=KFold(5, shuffle=True))", see: "project-validation" },
    "Hyperparameter optimisation (Optuna)": { what: "Searching a model's settings automatically, spending more trials where earlier ones did well.", example: "study = optuna.create_study(direction=\"minimize\")\nstudy.optimize(objective, n_trials=25)", see: "project-tuning" },
    "Ensemble learning": { what: "Combining several models so their errors partly cancel.", example: "Average the three models that scored best on validation.\nHere it did not beat the best single model, which is worth knowing.", see: "project-bakeoff" },
    "Imbalanced classification": { what: "Predicting rare events, where accuracy is misleading because always saying no is right most of the time.", example: "Recessions are about one month in eight.\nJudge the model on precision and recall, and move the threshold to suit the cost of a miss." },
    "Model explainability": { what: "Investigating how inputs affect a prediction, then testing whether an explanation remains reliable under changes.", example: "An attention map shows internal weights, not a causal explanation.\nCompare input perturbations, ablations and domain knowledge.", see: "project-attention" },

    "Keras": { what: "A high-level deep learning library. A network is a few lines, and the same code runs on TensorFlow, JAX or PyTorch.", example: "model = keras.Sequential([layers.LSTM(64), layers.Dense(12)])\nmodel.compile(\"adam\", \"mse\")\nmodel.fit(X, y, epochs=50)", see: "project-bakeoff" },
    "PyTorch": { what: "A deep learning framework built around explicit training loops. The usual choice for research and custom models.", example: "for xb, yb in loader:\n    loss = loss_fn(model(xb), yb)\n    optimizer.zero_grad(); loss.backward(); optimizer.step()" },
    "LSTM networks": { what: "Recurrent networks with a memory cell, built to carry information across long sequences.", example: "Read the last 12 monthly growth rates,\noutput the next 12 in one pass. This one runs in your browser.", see: "project-deploy" },
    "Convolutional networks": { what: "Networks that slide small filters across data to pick up local patterns: edges in an image, shapes in a time series.", example: "layers.Conv1D(16, kernel_size=7, activation=\"relu\")\nlayers.MaxPooling1D(2)", see: "project-bakeoff" },
    "Temporal convolutional networks": { what: "Convolutions that only look backwards, with gaps that widen layer by layer so the network sees far into the past cheaply.", example: "Dilations of 1, 2 and 4 with kernel 3 let the last output\nsee 29 months back. It was the best neural network in the test.", see: "project-bakeoff" },
    "Transformers and attention": { what: "Networks in which every position looks directly at every other and learns how much weight to give it. The architecture behind modern language models.", example: "attention = softmax(Q K^T / sqrt(d)) V\nEach row of weights sums to 1 and can be read back out.", see: "project-attention" },
    "Diffusion models": { what: "Generative models trained to remove noise, then run in reverse to turn noise into new samples.", example: "200 sampled 12-month paths give a forecast range.\nIts 90% range held the outcome 91% of the time.", see: "project-diffusion" },
    "Computer vision": { what: "Models that work on images: classification, detection and segmentation.", example: "A convolutional network reads a 28 by 28 pixel digit:\nconv 3x3 -> pool -> conv 3x3 -> pool -> dense -> 10 classes.", see: "project-vision" },

    "Large language models": { what: "Models trained on text to predict what comes next, which lets them write, summarise, classify and reason over language.", example: "Summarise a 40-page supplier contract into the five clauses\nthat affect cost, each with its page reference.", see: "project-ai-systems" },
    "Prompt design": { what: "Writing instructions that get consistent, checkable output from a language model.", example: "Role, task, the source text, the output format,\nand one rule: if the answer is not in the text, say so." },
    "Retrieval-augmented generation": { what: "Finding the relevant passages first, then having the model answer from those passages alone, with sources.", example: "Ask this site a question and see which three passages\na retriever would hand to the model.", see: "project-rag" },
    "Fine-tuning": { what: "Continuing to train a model on your own examples so a style, format or narrow skill becomes its default.", example: "500 graded examples of a support reply in house style.\nUse it when prompting alone can't hold the format.", see: "leadership" },
    "Agents and tool use": { what: "Letting a model plan steps and call tools, with limits on what it may do and a person approving anything that matters.", example: "Orchestrator routes a question to a retriever, an analyst\nand a checker, and asks a human before any change.", see: "project-ai-systems" },
    "LLM evaluation": { what: "A fixed set of real questions with known good answers, scored on every change. Without it, improvement is opinion.", example: "50 questions, graded for correct, grounded and complete.\nA prompt change ships only if the score does not fall.", see: "ops" },
    "Vector and keyword search": { what: "Two ways to find text: by meaning (embeddings) and by wording (keywords). Production retrieval usually merges both.", example: "BM25 scores every passage against the question.\nThe demo runs it in your browser in under a millisecond.", see: "project-rag" },

    "Spark": { what: "An engine for processing data too large for one machine, with the work spread across a cluster.", example: "df.filter(col(\"status\") === \"ok\")\n  .groupBy(\"site\")\n  .agg(avg(\"latency\"))", see: "project-pipelines" },
    "Data pipelines": { what: "Scheduled, tested steps that move data from where it is produced to where it is used.", example: "Ingest, validate, transform, publish.\nA failed check stops the run and alerts the owner.", see: "ops" },
    "Data modelling": { what: "Deciding how data is structured: entities, keys, grain and history.", example: "One fact table at order-line grain,\nwith customer, product and date dimensions around it." },
    "Data warehousing": { what: "One governed store for analytical data, organised so that questions are cheap to ask.", example: "Raw, cleaned and curated layers.\nAnalysts query the curated layer only." },
    "Workflow scheduling": { what: "Running jobs in the right order at the right time, and retrying or alerting when one fails.", example: "Nightly at 02:00: load, then transform, then refresh dashboards.\nEach step waits for the one before.", see: "project-pipelines" },
    "Data quality testing": { what: "Automated checks on data as it arrives: schema, ranges, completeness and freshness.", example: "assert len(prod) == 696\nassert np.isfinite(prod).all() and (prod > 0).all()", see: "ops" },
    "Cloud platforms": { what: "Rented compute, storage and managed services, so capacity follows demand.", example: "Train on a large machine for an hour, then serve the model\nfrom a small container that scales with traffic." },

    "Git": { what: "Version control. Every change is recorded, reviewable and reversible.", example: "git switch -c tcn-experiment\ngit commit -m \"Add temporal convolutional network\"\ngit push, then open a pull request for review" },
    "CI/CD (Jenkins, GitHub Actions)": { what: "Automation that tests every change and releases the ones that pass.", example: "on: [push]\nsteps: install, run pytest, build the Docker image", see: "project-deploy" },
    "Docker": { what: "Packaging a service with everything it needs, so it runs the same on a laptop, in CI and in production.", example: "FROM python:3.13-slim\nCOPY main.py model.json ./\nCMD [\"uvicorn\", \"main:app\"]", see: "project-deploy" },
    "FastAPI": { what: "A Python framework for building web services, with request validation built in.", example: "@app.post(\"/forecast\")\ndef forecast(req: History) -> Forecast: ...", see: "project-deploy" },
    "Experiment tracking": { what: "Recording every run with its data version, settings, seed and score, so results can be compared and repeated.", example: "100 tuning trials logged with their settings,\nvalidation error and duration.", see: "project-tuning" },
    "Model registry": { what: "A catalogue of trained models with their versions and validation evidence. Production pulls from it.", example: "forecast-lstm v3: trained to 1989-12, validation RMSE 2.95,\nstatus: staging." , see: "ops" },
    "Monitoring and drift detection": { what: "Watching a live model's inputs and errors, and alerting before a quiet failure becomes an expensive one.", example: "A model left alone since 1989 raised its first error alert\nin February 2001, as the recession began.", see: "ops" },
    "Automated testing": { what: "Code that checks other code, run on every change.", example: "def test_matches_training_time_forecasts():\n    assert np.allclose(served, expected, rtol=2e-4)", see: "project-deploy" },

    "Plotly": { what: "A charting library for interactive figures: hover, zoom and filtering without extra code.", example: "fig = px.line(df, x=\"date\", y=\"index\")\nfig.show()", see: "markets" },
    "Dashboards": { what: "A single screen that answers a recurring question, with the summary first and the detail one click away.", example: "One filter row at the top. Every chart below it\nredraws for the same period.", see: "markets" },
    "KPI design": { what: "Choosing the few measures that show whether an organisation is doing what it set out to do.", example: "A good KPI has an owner, a target, a direction\nand a decision that changes when it moves.", see: "project-scorecard" },
    "Balanced scorecard": { what: "A framework that tracks performance from four views at once: financial, customer, internal process, and learning and growth.", example: "Two measures per view, each with a target\nand a status: on track, watch, off track.", see: "project-scorecard" },
    "QlikView": { what: "A business intelligence tool for interactive dashboards over associated data.", example: "A management accounts dashboard: select a cost centre\nand every chart filters to it.", see: "career" },
    "Data storytelling": { what: "Arranging findings so a decision-maker sees what happened, why it matters and what to do.", example: "Lead with the finding, show one chart that proves it,\nend with the decision it supports." },

    "Team management": { what: "Setting direction, sharing out work and removing obstacles so a team delivers.", example: "Weekly priorities agreed on Monday,\nblockers raised the day they appear, results reviewed monthly.", see: "leadership" },
    "Hiring": { what: "Defining the role, assessing fairly and choosing people who raise the team's level.", example: "A work-sample exercise on real, messy data,\nscored against criteria written before the first interview." },
    "Coaching and mentoring": { what: "Helping people solve their own problems and grow into bigger ones.", example: "In a one-to-one: what have you tried,\nwhat would you do next, and what do you need from me?" },
    "Performance and development": { what: "Clear expectations, honest feedback and a plan for each person's next step.", example: "Three goals a quarter, feedback within a week of the event,\nand a development plan the person owns." },
    "Change management": { what: "Helping people move from one way of working to another, and making the new way stick.", example: "Start with one team, show the result, train the next,\nthen retire the old process on a stated date." },
    "Agile delivery": { what: "Working in short cycles with something usable at the end of each.", example: "Two-week sprints. Each ends with a demo to the person\nwho will use the work.", see: "leadership" },
    "Project and programme management": { what: "Planning scope, time and risk so that work finishes and the benefit arrives.", example: "A milestone plan, a risk log reviewed weekly,\nand one named owner per deliverable." },

    "Data and AI strategy": { what: "Deciding where data and AI will create value, and what must be built first to get there.", example: "Three business outcomes, the data each needs,\nand the foundations to fix before any model is built.", see: "leadership" },
    "Roadmaps and prioritisation": { what: "Ordering work by value and effort, and saying no to the rest.", example: "Score each request for value, confidence and effort.\nFund the top five and publish the list." },
    "Stakeholder management": { what: "Keeping the people who depend on the work informed, involved and realistic.", example: "A domain lead signs off the success measure before work starts,\nand sees progress every two weeks.", see: "leadership" },
    "Executive communication": { what: "Giving senior leaders the answer, the confidence and the decision needed, in that order.", example: "One page: the recommendation, the range of outcomes,\nthe risk, and what you need from them." },
    "Business cases and value tracking": { what: "Estimating what a piece of work is worth before it starts, and measuring what it delivered after.", example: "Expected benefit, cost and payback up front.\nThe same measure reported six months after launch." },
    "Data governance": { what: "Ownership, quality, access and retention rules for data, with someone accountable for each domain.", example: "Every dataset has an owner, a documented meaning\nand a retention period.", see: "ops" },
    "Responsible AI": { what: "Making sure AI systems are fair, explainable, secure and overseen by people.", example: "Before launch: who could this harm, how would we know,\nand who can switch it off?" },
    "Budget and vendor management": { what: "Planning spend, choosing suppliers and holding them to what was agreed.", example: "Compare build against buy over three years,\nincluding the cost of running it." }
  },

  /* Shown on the home page as a four-step path. */
  armPath: [
    { year: "2015", role: "PMO Analyst" },
    { year: "2017", role: "Operations Analyst and Data Engineering" },
    { year: "2019", role: "Senior Data Scientist" },
    { year: "2022", role: "Data Science Manager" }
  ],

  career: [
    {
      company: "Arm",
      place: "Cambridge",
      span: "2015 to now",
      roles: [
        {
          title: "Data Science Manager",
          dates: "Sep 2022 to now",
          text: "Managing data science: AI systems and forecasting models for the business."
        },
        {
          title: "Senior Data Scientist",
          dates: "Jun 2019 to Sep 2022",
          text: "Applied the data science life cycle to business problems, choosing between simple statistics, exploratory analytics, statistical modelling and machine learning by what delivered the most value with the least complexity. Primary focus: business forecasting and leadership insight and foresight."
        },
        {
          title: "Operations Analyst and Data Engineering",
          dates: "Jun 2017 to Jun 2019",
          text: "Built big data pipelines with Spark and Scala, Jenkins, Chronos and Mesos. Developed leadership dashboards for the group, designing summary KPIs presented through an interactive balanced scorecard."
        },
        {
          title: "PMO Analyst",
          dates: "Dec 2015 to Jun 2017",
          text: "Designed, managed and delivered enterprise project management applications for technical audiences, and built strong relationships across the organisation."
        }
      ]
    },
    {
      company: "The Old Gym Limited",
      place: "Part-time",
      span: "2022 to now",
      roles: [{ title: "Director", dates: "Jul 2022 to now", text: "" }]
    },
    {
      company: "Marsh McLennan",
      place: "Norwich",
      span: "2014 to 2015",
      roles: [
        {
          title: "Programme Analyst",
          dates: "Nov 2014 to Dec 2015",
          text: "Designed, developed and implemented premium reporting that was chargeable to customers, adding a new revenue stream. Enhanced automated reporting."
        }
      ]
    },
    {
      company: "Bertram Books",
      place: "Norwich",
      span: "2013 to 2014",
      roles: [
        {
          title: "Data Analyst",
          dates: "Jan 2013 to Nov 2014",
          text: "Margin optimisation and algorithmic trading, increasing annual gross profit in the region of 5 to 7 million."
        }
      ]
    },
    {
      company: "Kinnerton Confectionery",
      place: "Fakenham",
      span: "2012",
      roles: [
        {
          title: "Finance Analyst",
          dates: "Feb 2012 to Dec 2012",
          text: "Developed and deployed a QlikView dashboard for latest estimates and management accounts."
        }
      ]
    },
    {
      company: "Premier Foods",
      place: "Spalding",
      span: "2010 to 2011",
      roles: [
        {
          title: "Inventory Analyst",
          dates: "Jun 2010 to Dec 2011",
          text: "Automated production line reporting and optimised warehouse capacity and throughput, reducing operating costs."
        }
      ]
    }
  ],

  education: [
    {
      title: "Postgraduate programme, Data Science",
      school: "City St George's, University of London",
      dates: "2023 to 2024",
      note: "Digital and Technology Solutions Specialist integrated degree, data analytics specialist route."
    },
    {
      title: "MSc Data Science",
      school: "City St George's, University of London",
      dates: "2021 to 2023",
      note: "First Class. Data science and machine learning systems."
    },
    {
      title: "BSc (Hons) Combined STEM, Data Science",
      school: "The Open University",
      dates: "2013 to 2020",
      note: "First Class. Data science, statistics and software engineering."
    },
    {
      title: "AAT Level 2",
      school: "Home Learning College",
      dates: "2012 to 2013",
      note: ""
    }
  ],

  projects: [
{
  "id": "uncertainty-decisions",
  "group": "ml",
  "glyph": "forecast",
  "tags": [
    "Conformal prediction",
    "Changing demand",
    "Inventory decisions"
  ],
  "title": "Uncertainty that changes a decision",
  "summary": "A forecast is only useful if it changes what you do. Compare fixed and adaptive prediction intervals, then see the stock and shortage costs when demand moves.",
  "meta": [
    {
      "label": "Scenario",
      "value": "Synthetic warehouse demand"
    },
    {
      "label": "Runs",
      "value": "Live, deterministic browser calculations"
    },
    {
      "label": "Compare",
      "value": "Split and adaptive conformal intervals"
    }
  ],
  "demo": "lab-decisions",
  "intro": [
    "A point forecast gives one number. An interval shows how wrong it could be, and a decision rule translates that uncertainty into stock, staffing or capacity. This lab connects all three steps using a small warehouse example.",
    "Change demand drift, coverage and the cost of a shortage. Every comparison uses the same synthetic demand path, and each decision is made before that day’s demand is revealed. These are transparent teaching implementations, not a claim about a deployed inventory system."
  ],
  "sections": [
    {
      "heading": "What a useful pilot measures",
      "list": [
        "Agree the replenishment lead time and the real costs of missed demand, excess stock and delayed service with an operations owner.",
        "Build point-in-time forecasts and calibrate on past errors. Track interval coverage by product, location and season as well as the overall average.",
        "Compare against the current ordering policy in shadow mode. Report service level, stock cost and operational constraints alongside prediction accuracy."
      ]
    },
    {
      "heading": "The conclusion to take into production",
      "text": "Choose the policy that improves the operational outcome under realistic constraints. Wider intervals can recover coverage while making stock expensive. Adaptation can respond to change, but delayed outcomes and abrupt shifts still matter; observed coverage in one simulation is not a guarantee for every product or future period."
    },
    {
      "heading": "Compare with modern forecasting models",
      "text": "Keep the forecasting model, uncertainty method and decision rule separate so each can be evaluated. The research explorer shows official model samples and mechanisms for changing conditions.",
      "link": {
        "route": "project-forecast-frontier",
        "label": "Open the forecasting research explorer"
      }
    }
  ]
},
{
  "id": "forecast-frontier",
  "group": "forecast",
  "glyph": "forecast",
  "tags": [
    "Five research approaches",
    "Decision costs",
    "Live comparisons"
  ],
  "title": "Forecasting frontier: from research to decisions",
  "summary": "What changes when demand shifts, variables move together, or an event appears in the news? Compare five forecasting ideas on the same scenario and see the cost of being wrong.",
  "meta": [
    {
      "label": "Research",
      "value": "FreTA · TimeH2O · Fit2Mix · Chronos-2 · TimeOmni-o1"
    },
    {
      "label": "Try it",
      "value": "Change the scenario, compare forecasts, inspect the code"
    },
    {
      "label": "Evidence",
      "value": "Official sample runs + computed teaching experiments"
    },
    {
      "label": "Reviewed",
      "value": "19 December 2026"
    }
  ],
  "demo": "lab-forecast-frontier",
  "intro": [
    "A useful forecast changes an action: how much to order, how many people to schedule, or how much capacity to reserve. A lower error only matters if it improves that decision.",
    "This page pairs small official-model runs with interactive experiments that isolate the ideas behind recent research. Saved official outputs include their inputs, versions and measured results. The separate teaching mechanisms run in your browser; they are not implementations of the full research models."
  ],
  "sections": [
    {
      "heading": "The decision comes first",
      "text": "Choose the horizon and information available at the time of the decision. Agree the cost of shortages and excess capacity with the person who owns the outcome. Then test whether a new model improves that decision across different seasons, sites and demand regimes."
    },
    {
      "heading": "Keep the classical comparison",
      "text": "The existing forecasting lab tests statistical and neural models on public industrial production data. Use it alongside these mechanism experiments: new research does not remove the need for a strong baseline.",
      "link": {
        "route": "project-bakeoff",
        "label": "Open the historical model comparison"
      }
    },
    {
      "heading": "From a demo to a team deliverable",
      "list": [
        "Domain owner: define the decision, lead time and failure costs. Data engineer: create versioned, point-in-time inputs and known-future covariates.",
        "Data scientist: reproduce the baseline, evaluate by forecast origin and segment, and check interval calibration. ML engineer: measure serving cost and latency on target hardware.",
        "Product owner: run the model in shadow mode, agree the fallback, and monitor the business outcome after rollout."
      ]
    }
  ]
},{
  "id": "vision-frontier",
  "group": "vision",
  "glyph": "ai",
  "tags": [
    "Real driving footage",
    "Detector inspection",
    "Model internals",
    "Braking simulation"
  ],
  "title": "Vision frontier: real road footage and detection",
  "summary": "Inspect real dashcam footage with recorded detector boxes, change thresholds and replay missed observations. Then test speed and braking in a controlled simulation and step inside five vision architectures.",
  "meta": [
    {
      "label": "Try it",
      "value": "Replay real frames, inspect boxes and compare scenarios"
    },
    {
      "label": "Inside five models",
      "value": "OpenVGL · MARS · SAM1K · SigLIP-HD · D4RT"
    }
  ],
  "demo": "lab-vision-frontier",
  "intro": [
    "Start with a real pedestrian crossing. Watch the recorded detector outputs, change the score threshold and inspect the human labels. Then explore controlled braking experiments and the five research models below.",
    "The road footage uses actual Faster R-CNN predictions recorded on a local CPU. The separate simulator uses synthetic observations and explicit tracking and braking rules. The model exercises automatically cycle their parameters through named scenarios, with manual controls retained."
  ],
  "sections": [
    {
      "heading": "From road pixels to a reviewable decision",
      "text": "The footage viewer shows actual per-frame detections and separate human annotations. Its image-region flags are transparent review rules, not distance or collision estimates. The synthetic simulator then separates observation, motion tracking, geometry and braking so each can be changed independently. The five research papers contribute different representations and outputs; they are not presented as a combined vehicle controller."
    },
    {
      "heading": "A practical inspection pilot",
      "list": [
        "Start with a labelled sample of real products, including rare faults, difficult lighting and camera changes. Keep whole production batches outside training.",
        "Compare classification for routing with segmentation for measurement. Test tracking if the same item appears in several frames. Add geometry only when the decision needs depth or physical size.",
        "Have the operator review uncertain cases. Record missed defects, false rejects, review minutes and throughput, then compare the complete process with the current method."
      ]
    },
    {
      "heading": "Build intuition with a small real network",
      "text": "Draw a digit, generate one from noise, and change the network layers. The digit studio runs trained weights locally, so the effect of an architecture change is visible immediately.",
      "link": {
        "route": "project-vision",
        "label": "Open the editable digit studio"
      }
    }
  ]
},

    {
      id: "ai-systems",
      group: "ai",
      tags: ["Agent orchestration", "Orchestration patterns", "Reliability", "Human approval"],
      title: "AI systems",
      methods: ["Large language models", "Agent orchestration", "Machine learning", "Statistics"],
      summary: "AI systems that put large language models and machine learning to work on real business questions, with agents that divide the work and a person who signs off what matters.",
      demo: "orchestra",
      demoTitle: "Orchestrating agents: a working miniature",
      demoNote: "The routing here is a set of rules, and the tools run in your browser on this site's public lab data. It shows the pattern, not a production system.",
      sections: [
        {
          heading: "The question",
          text: "A model on its own answers nothing. It becomes useful when it is connected to trusted data, tested properly, and delivered to the place where a decision gets made. As tasks grow, one model doing everything becomes hard to test and hard to trust, so the work is divided."
        },
        {
          heading: "How I approach orchestration",
          list: [
            "One orchestrator owns the plan. It decides which specialist to call and in what order, and it is the only one that answers the user.",
            "Specialists are narrow. Each has one job, one set of tools and a short instruction, which makes each one testable on its own.",
            "A checker verifies before anything is returned. It re-derives numbers and confirms the sources exist.",
            "A person approves anything that changes a system. Reading is automatic. Writing waits for a yes.",
            "Every message is logged, so a wrong answer can be traced to the step that caused it."
          ]
        },
        {
          heading: "Where it applies to markets",
          text: "The same pattern, with scouts, a head of desk, a risk officer and a human sign-off, is replayed on real simulation data on the agent desk page.",
          link: { route: "desk", label: "Open the agent desk" }
        }
      ]
    },
    {
      id: "forecasting",
      group: "forecast",
      tags: ["Holt-Winters", "Conformal intervals", "Rolling-origin backtest"],
      title: "Business forecasting",
      methods: ["Time series forecasting", "Statistical modelling", "Machine learning"],
      summary: "Forecasting models that give leadership an earlier, clearer view of where the business is heading.",
      demo: "forecast2",
      demoTitle: "A forecast you can test",
      demoNote: "A synthetic monthly series. The model is fitted in your browser at every forecast date, and its intervals come from its own past errors.",
      sections: [
        {
          heading: "The question",
          text: "Planning depends on a view of the future. Leaders need to know what is likely to happen, how wide the range of outcomes is, and what would have to change for the picture to move."
        },
        {
          heading: "How I approach it",
          list: [
            "Begin with a statistical baseline. A simple model people understand beats a complex one they don't trust.",
            "Add machine learning where it proves itself in back-testing.",
            "Report a range as well as a number, so the forecast says how sure it is.",
            "Keep it sustainable: refreshed on a schedule, monitored, and cheap to maintain."
          ]
        }
      ]
    },
    {
      id: "scenarios",
      group: "quant",
      tags: ["Monte Carlo", "Prediction intervals", "Sensitivity analysis"],
      title: "Scenario modelling under uncertainty",
      methods: ["Monte Carlo simulation", "Bass diffusion", "Price elasticity", "Correlated shocks", "Sensitivity analysis"],
      summary: "A market model that carries uncertainty all the way through: thousands of simulated futures, prediction intervals, and a ranking of which assumptions drive the spread.",
      demo: "econ",
      demoTitle: "A market model with its uncertainty showing",
      demoNote: "An illustrative model with made-up assumptions. Move a slider and 4,000 futures are simulated again in your browser.",
      sections: [
        {
          heading: "The question",
          text: "Large decisions rest on assumptions about growth, adoption and price. A single line on a chart hides how uncertain each of those is. This model makes every assumption a distribution and shows the range of outcomes that follows."
        },
        {
          heading: "What is inside",
          list: [
            "Market growth follows a mean with persistent shocks (an AR(1) process), because a strong year tends to be followed by another.",
            "Adoption follows a Bass diffusion curve, the standard S-shape for new technology, with an uncertain ceiling and speed.",
            "Price falls along a trend with noise, and volume responds to price through an elasticity.",
            "Growth and price shocks are drawn together with a chosen correlation, using a Cholesky factor.",
            "Every run of the model is one possible future. The fan chart shows the middle 50% and 90% of them."
          ]
        },
        {
          heading: "How I use a model like this",
          list: [
            "Report a range and a probability of beating plan, not one number.",
            "Use the sensitivity chart to decide where better data is worth paying for.",
            "Keep it simple enough to explain in the meeting where it is used.",
            "Check the intervals later against what happened. A 90% range should hold nine times in ten."
          ]
        }
      ]
    },
    {
      id: "pipelines",
      group: "eng",
      tags: ["Spark", "Databricks", "Declarative pipelines", "Data quality"],
      title: "Big data pipelines",
      methods: ["Spark", "Scala", "Jenkins", "Chronos", "Mesos"],
      summary: "Big data pipelines built with Spark and Scala, scheduled with Chronos on Mesos and released through Jenkins.",
      demo: "pipes",
      demoNote: "Synthetic order events, processed in your browser by the same steps a production job would run. The tools named are typical choices for each layer.",
      demoTitle: "A pipeline you can run",
      flow: {
        stages: [
          { label: "Sources", detail: "Raw data arrives from the systems that produce it." },
          { label: "Spark jobs", detail: "Jobs written in Scala and run on Spark clean, join and aggregate the data at scale." },
          { label: "Schedule", detail: "Chronos runs the jobs on a schedule across a Mesos cluster." },
          { label: "Release", detail: "Jenkins builds, tests and ships each change to the pipeline code." },
          { label: "Dashboards", detail: "Curated data feeds the analytics and leadership dashboards downstream." }
        ]
      },
      sections: [
        {
          heading: "The question",
          text: "Dashboards and models are only as reliable as the data underneath them. The pipelines had to run on time, at scale, without someone watching."
        },
        {
          heading: "What I built",
          list: [
            "Big data pipelines using Spark and Scala.",
            "Scheduling with Chronos on Mesos.",
            "Build and release through Jenkins."
          ]
        }
      ]
    },
    {
      id: "margin",
      group: "quant",
      tags: ["Price elasticity", "Bootstrap", "Decision under uncertainty"],
      title: "Margin optimisation",
      methods: ["Pricing analytics", "Optimisation", "Algorithmic trading"],
      summary: "Margin optimisation and algorithmic trading for a book wholesaler, increasing annual gross profit in the region of 5 to 7 million.",
      demo: "pricing",
      demoTitle: "Pricing when demand is uncertain",
      demoNote: "Synthetic sales data. Price sensitivity is estimated in your browser by regression, with a bootstrap of 600 resamples for the uncertainty.",
      sections: [
        {
          heading: "The question",
          text: "A wholesaler sells a very large range at thin margins. Small, well-judged price changes across that range add up quickly."
        },
        {
          heading: "The result",
          text: "Margin optimisation and algorithmic trading increased annual gross profit in the region of 5 to 7 million."
        }
      ]
    },

    /* ---------- Lab: worked examples on public data ---------- */
    {
      id: "validation",
      group: "ml",
      tags: ["Walk-forward", "Leakage", "Time-series CV"],
      glyph: "validation",
      title: "Train, test and walk-forward validation",
      summary: "Why a time series can't be shuffled, and how to test a forecast the way it will be used.",
      meta: [
        { label: "Data", value: "US industrial production, monthly" },
        { label: "Period", value: "1947 to 2004" },
        { label: "Stack", value: "Python, scikit-learn, statsmodels, Plotly" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-validation",
      intro: [
        "A forecast is used in one direction: you stand at a point in time and look forward. The test of a forecasting model has to respect that. If rows are shuffled before splitting, the model is trained on months that come after the ones it is tested on, and the score flatters it.",
        "This page uses 58 years of US industrial production to show the split I use, what goes wrong with a shuffled split, and how walk-forward validation replays the past one forecast at a time."
      ],
      sections: [
        {
          heading: "How the split works",
          list: [
            "Train on the early years. Fit every model here.",
            "Validate on the next block. Choose model orders and hyperparameters here, and nowhere else.",
            "Test on the final block, once. This is the number that gets reported.",
            "Leave a gap the length of the forecast horizon between blocks, so no training target overlaps a test target."
          ]
        },
        {
          heading: "Credit",
          text: "Framing a series as a supervised learning problem with sliding windows, starting from a persistence baseline, and validating by walking forward are practices Jason Brownlee has taught widely through Machine Learning Mastery. The code and experiments here are my own."
        }
      ],
      code: {
        caption: "The walk-forward loop, from lab/experiments.py",
        text: "preds, res = [], None\nfor o in TEST_ORIGINS:                 # a new forecast every 3 months\n    if (o - VAL_END) % 12 == 0:        # refit the parameters once a year\n        res = arima_fit(y[: o + 1], order)\n        preds.append(res.forecast(H))\n    else:                              # in between: same parameters, new data\n        preds.append(res.apply(y[: o + 1]).forecast(H))\n\nerrors = np.stack(preds) - actuals(y, TEST_ORIGINS)\nrmse_by_horizon = np.sqrt(np.mean(errors ** 2, axis=0))"
      }
    },
    {
      id: "bakeoff",
      group: "forecast",
      tags: ["Matched comparisons", "Foundation models", "TimeGrad", "Prediction intervals"],
      glyph: "bakeoff",
      title: "Forecasting models: baselines, frontier and diffusion",
      summary: "Compare classical models, neural networks, frontier forecasters and TimeGrad. Inspect accuracy, prediction intervals and actual outcomes on matching tests.",
      meta: [
        { label: "Data", value: "Public macro and market data; labelled synthetic cases" },
        { label: "Task", value: "Compare point forecasts and predictive distributions" },
        { label: "Stack", value: "Keras on JAX, Prophet, statsmodels, Plotly" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-models",
      intro: [
        "Deep learning gets the attention in forecasting. On a single macroeconomic series with a few hundred observations, the honest question is whether it earns its complexity. This project runs the comparison properly and lets the numbers answer.",
        "The original industrial-production test includes naive and drift baselines, statistical models, Prophet, neural networks and an ensemble, plus DLinear, N-HiTS and PatchTST. The frontier comparisons and TimeGrad are brought together here on their matching targets and horizons. A small foundation-model case study, a streaming adaptation test and a multi-year market test answer different questions; their raw scores are not pooled into one ranking."
      ],
      sections: [
        {
          heading: "How each model sees the problem",
          list: [
            "Naive: the index stays where it is. Drift: it keeps growing at its historical average.",
            "ETS and ARIMA: fitted to the level of the series, refitted as new data arrives.",
            "Prophet: a piecewise linear trend, with its flexibility tuned on validation data.",
            "LSTM, CNN and TCN: read the last 12 to 48 monthly growth rates and predict the next 12 in one pass. Refitted once a year and averaged over three random seeds."
          ]
        },
        {
          heading: "What I take from it",
          text: "The result I care about is the gap to the baseline, because that gap is what a business would be paying for. A model that can't clear the naive forecast out of sample doesn't ship, whatever its architecture."
        }
      ],
      code: {
        caption: "The temporal convolutional network, from lab/experiments.py",
        text: "x = inp\nfor d in [1, 2, 4, 8][: p[\"depth\"]]:        # each block doubles the receptive field\n    r = layers.Conv1D(p[\"filters\"], p[\"kernel\"], padding=\"causal\",\n                      dilation_rate=d, activation=\"relu\")(x)\n    r = layers.Dropout(p[\"dropout\"])(r)\n    r = layers.Conv1D(p[\"filters\"], p[\"kernel\"], padding=\"causal\",\n                      dilation_rate=d, activation=\"relu\")(r)\n    if x.shape[-1] != p[\"filters\"]:\n        x = layers.Conv1D(p[\"filters\"], 1)(x)   # match channels for the skip\n    x = layers.Activation(\"relu\")(layers.Add()([x, r]))\nx = layers.Flatten()(layers.Cropping1D((lookback - 1, 0))(x))  # last time step\nmodel = keras.Model(inp, layers.Dense(H)(x))               # 12 outputs"
      }
    },
    {
      id: "tuning",
      group: "ml",
      tags: ["Optuna", "Error surface", "Bayesian search"],
      glyph: "tuning",
      title: "Hyperparameter optimisation",
      summary: "Grid search for ARIMA and Bayesian optimisation for the neural networks, scored on validation data the test never sees.",
      meta: [
        { label: "Data", value: "US industrial production, monthly" },
        { label: "Search", value: "Grid search, Optuna TPE" },
        { label: "Stack", value: "Optuna, Keras on JAX, statsmodels, Plotly" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-tuning",
      intro: [
        "Tuning is where good validation is most easily lost. Every setting tried is another look at the data, so the search has to run on a validation set that is kept apart from the final test.",
        "ARIMA has two integer settings, so an exhaustive grid is cheap. The neural networks have four to six settings each, some of them continuous, so they get 25 trials of Bayesian optimisation, which spends its budget where earlier trials did well."
      ],
      sections: [
        {
          heading: "Rules I hold a search to",
          list: [
            "Score on validation data from after the training period. The test set stays closed.",
            "Fix the budget before starting, and record every trial.",
            "Compare the tuned score with the untuned baseline. If tuning buys little, the model family is the limit.",
            "Check the winner across random seeds before believing it."
          ]
        }
      ],
      code: {
        caption: "The Optuna objective, from lab/experiments.py",
        text: "def objective(trial):\n    lookback, p = suggest(trial, kind)          # sample a configuration\n    model, mu, sd, epochs = fit(kind, lookback, p, g, TRAIN_END, seed=0)\n    forecasts = predict(model, mu, sd, lookback, g, y, VAL_ORIGINS)\n    return rmse(forecasts - actuals(y, VAL_ORIGINS))   # validation error\n\nstudy = optuna.create_study(direction=\"minimize\",\n                            sampler=optuna.samplers.TPESampler(seed=42))\nstudy.optimize(objective, n_trials=25)"
      }
    },
    {
      id: "macro",
      group: "quant",
      tags: ["VAR", "Impulse responses", "Okun law"],
      glyph: "macro",
      title: "A small macro model",
      summary: "A vector autoregression of US growth, inflation, unemployment and interest rates, used to trace how a shock moves through the economy.",
      meta: [
        { label: "Data", value: "US quarterly macro series" },
        { label: "Period", value: "1959 to 2009" },
        { label: "Stack", value: "statsmodels VAR, Plotly" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-macro",
      intro: [
        "Economic variables move together. Growth, inflation, unemployment and interest rates each respond to the others with a delay, so a model of one in isolation misses most of the story.",
        "A vector autoregression treats all four as one system. Once it is estimated, you can ask what happens to the rest when one of them is hit by a surprise, and compare a baseline forecast with a what-if scenario."
      ],
      sections: [
        {
          heading: "Reading it with care",
          list: [
            "Shocks are identified by ordering the variables (growth, inflation, unemployment, interest rate). A different ordering gives different responses.",
            "This is a reduced-form model of historical co-movement. It describes what tended to follow what. It is not a statement about policy.",
            "The sample ends in 2009. The relationships are estimated from the half century before that."
          ]
        }
      ],
      code: {
        caption: "Estimating the model, from lab/experiments.py",
        text: "model = VAR(df)                         # gdp growth, inflation, unemployment, rate\np = int(model.select_order(8).aic)       # lag length chosen by AIC\nres = model.fit(p)\nirf = res.irf(16)                       # responses over 16 quarters\nlo, hi = irf.errband_mc(orth=True, repl=500, signif=0.10, seed=1)\nbaseline = res.forecast(df.values[-p:], 12)"
      }
    },
    {
      id: "deploy",
      group: "eng",
      tags: ["FastAPI", "Docker", "CI/CD"],
      glyph: "deploy",
      title: "From notebook to app",
      summary: "A trained LSTM running live in your browser, and the path a model takes from experiment to a service people can use.",
      meta: [
        { label: "Model", value: "LSTM, trained on data to 1989" },
        { label: "Serving", value: "In the browser, and FastAPI in Docker" },
        { label: "Stack", value: "JavaScript, FastAPI, Docker, GitHub Actions" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-deploy",
      flow: {
        stages: [
          { label: "Train", detail: "Train and validate in Python. The output is a set of weights and the scaling constants that go with them." },
          { label: "Export", detail: "Write the weights to a plain JSON file. Nothing about serving depends on the training framework." },
          { label: "Serve", detail: "A small FastAPI service loads the JSON and runs the forward pass in NumPy. One endpoint takes recent history and returns a 12-month forecast." },
          { label: "Package", detail: "A Docker image with three dependencies. The same image runs on a laptop, in CI and in production." },
          { label: "Release", detail: "GitHub Actions runs the tests on every change, including one that checks the service reproduces the training-time forecasts, then builds the image." },
          { label: "Watch", detail: "Log inputs, outputs and latency. Compare forecasts with outcomes as they arrive, and agree in advance what triggers a retrain." }
        ]
      },
      intro: [
        "A model is finished when someone can use it. The forecast below is computed on your device as you move the slider: the LSTM from the comparison project, exported as a small JSON file and run by forty lines of JavaScript.",
        "The same weights also sit behind a small web service. Both are in the lab folder that ships with this site."
      ],
      sections: [
        {
          heading: "What deployment has to guarantee",
          list: [
            "The served model gives the same answers as the trained one. That is a test, and it runs on every change.",
            "The service has few dependencies and starts quickly.",
            "Every prediction is logged with its inputs, so errors can be measured once the outcome is known.",
            "There is a way back: the previous version can be restored in one step."
          ]
        }
      ],
      code: {
        caption: "The service, from lab/app/main.py",
        text: "@app.post(\"/forecast\", response_model=Forecast)\ndef forecast(req: History) -> Forecast:\n    \"\"\"Twelve-month forecast from the most recent index values.\"\"\"\n    if len(req.index) < MODEL.lookback + 1:\n        raise HTTPException(422, f\"Need at least {MODEL.lookback + 1} monthly values\")\n    levels = MODEL.forecast_levels(np.asarray(req.index, dtype=float))\n    return Forecast(horizon_months=12, index=[round(float(v), 2) for v in levels])"
      }
    },
    {
      id: "rag",
      group: "ai",
      tags: ["Retrieval", "RAG evaluation", "BM25 and hybrid search", "Runs in the browser"],
      glyph: "rag",
      title: "A retrieval pipeline, and how to evaluate one",
      summary: "Ask this site a question, then see the test behind the search box: labelled questions, four retrievers, hit rates, the questions each one misses and why, and a guard for questions with no answer.",
      meta: [
        { label: "Corpus", value: "The text of this site" },
        { label: "Retrievers", value: "Word overlap, TF-IDF, BM25, hybrid with rank fusion" },
        { label: "Stack", value: "JavaScript, no server" },
        { label: "Type", value: "Lab project" }
      ],
      demo: "lab-rag",
      flow: {
        stages: [
          { label: "Chunk", detail: "Split the source documents into passages small enough to be specific and large enough to make sense alone. Here, each paragraph or list on this site is one passage." },
          { label: "Index", detail: "Turn each passage into something searchable. This demo counts words for BM25. A production pipeline would usually add embeddings so that meaning matches as well as wording." },
          { label: "Retrieve", detail: "Score every passage against the question and keep the best few. Everything downstream depends on this step." },
          { label: "Generate", detail: "Pass the question and the retrieved passages to a language model, with an instruction to answer only from them and cite them. This demo stops before that step and shows you the passages." },
          { label: "Evaluate", detail: "Score the pipeline against a fixed set of real questions with known answers. Measure retrieval and generation separately." }
        ]
      },
      intro: [
        "Retrieval-augmented generation has two halves. First find the passages that could answer the question. Then have a language model write an answer from those passages alone.",
        "Most failures happen in the first half. If the right passage isn't retrieved, no model can recover. This demo runs that half for real, so you can see what a retriever returns and how it scores.",
        "A demo that returns plausible passages is not evidence. The second part of the page is the evaluation: a fixed set of labelled questions scored in your browser, including paraphrases that keyword search struggles with and questions the site cannot answer at all."
      ],
      sections: [
        {
          heading: "What I would change for production",
          list: [
            "Add embedding search alongside keywords, and merge the two rankings.",
            "Rerank the top results with a stronger model before generation.",
            "Keep document permissions with each passage, so people only retrieve what they are allowed to read.",
            "Build the evaluation set first, from real questions."
          ]
        }
      ]
    },

    {
      id: "sentiment",
      group: "ai",
      tags: ["Sentiment analysis", "Aspect sentiment", "Real customer reviews", "Runs in the browser"],
      glyph: "rag",
      title: "What is costing us recommendations? 22,000 real customer reviews",
      summary: "One business question answered from real customer comments: which complaints go with not recommending a product, where, and what to fix first. Aspect sentiment, stance, emotion and a twelve-model comparison, with the real sentences behind every number.",
      meta: [
        { label: "Data", value: "22,628 real clothing reviews (public domain), plus GoEmotions" },
        { label: "Models", value: "TF-IDF and logistic regression against VADER, naive Bayes, SVM, random forest, CNN and LSTM" },
        { label: "Stack", value: "scikit-learn, statsmodels, Keras on JAX, plain JavaScript" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-sentiment",
      intro: [
        "Sentiment analysis is usually shown as a score going up and down. A business does not need the score. It needs to know what customers are unhappy about, how much each complaint costs, and which one to fix first.",
        "This project takes that question to 22,628 real reviews from one online clothing retailer, where about one customer in five does not recommend what they bought. Every number on the page can be opened to read the real sentences behind it, and the model that reads them runs in your browser."
      ],
      sections: [
        {
          heading: "How it is built",
          list: [
            "Star ratings and the recommend box are the labels, so nothing was labelled by hand. Reviews are split by product, and every model is scored once on products it never saw.",
            "Twelve models are compared on the same split, from a word list with no training to a convolutional network and an LSTM with attention. The baseline is TF-IDF of words and word pairs into logistic regression.",
            "Each review is split into sentences. Each sentence is scored, tagged with the aspects it mentions, and checked for whether it says the item runs small or large. A regression then says which complaints go with not recommending.",
            "Sentence scores are cross-fitted by product, so no review is scored by a model that saw its rating. The aspect word lists were fixed before any result, then checked against topics found with no lists at all."
          ]
        },
        {
          heading: "Using the same pipeline on forum discussion, such as sentiment towards Arm",
          list: [
            "Collect posts and comments that mention the term through Reddit's official API, with the script in the lab folder, and load the file on this page.",
            "Resolve the name first. Most uses of the word arm are not about the company, so a mention only counts with chip or company context.",
            "Score per target and per sentence, not per thread, and read the trend, not the level.",
            "Check for repeated text and bursts before calling a shift in sentiment a shift in opinion."
          ]
        }
      ]
    },

    /* ---------- Advanced ---------- */
    {
      id: "vision",
      group: "vision",
      tags: ["Live diffusion", "Editable layers", "Drawing + recognition", "Local inference"],
      glyph: "attention",
      title: "Computer vision: draw, generate and edit a network",
      summary: "Generate a digit from noise with a small trained diffusion model, edit network layers and swap output heads. Then draw for the MNIST classifier and inspect its feature maps.",
      meta: [
        { label: "Data", value: "UCI / sklearn 8×8 digits + MNIST 28×28 digits" },
        { label: "Models", value: "Conditional diffusion, digit classifiers and CNN" },
        { label: "Stack", value: "PyTorch, Keras, plain JavaScript inference" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-vision",
      intro: [
        "Recognition reads an image and predicts a label. Generation starts with noise and builds an image. The studio below runs both with small trained networks: choose a digit, change a layer, inspect the code and watch the result.",
        "The first lab uses 8×8 handwritten digits for a small, editable diffusion model and classifier. The second uses the existing 28×28 MNIST CNN. Their datasets, architectures and scores are separate.",
        "In the MNIST section, two versions were trained, identical except that one saw distorted copies of the training images. Their clean test scores are similar, but they behave differently when the input moves."
      ],
      sections: [
        {
          heading: "How the MNIST classifier is built",
          list: [
            "Two convolution layers with max pooling find strokes and then shapes. Two dense layers turn those into ten probabilities.",
            "Trained with Adam on 54,000 images, with 6,000 held out to watch for overfitting. The 10,000 test images are scored once, at the end.",
            "Augmentation uses OpenCV: each pass through the data rotates every image by up to 20 degrees, shifts it by up to 3 pixels and rescales it.",
            "Your drawing is prepared the way the original dataset was: fitted into a 20 by 20 box and centred by its centre of mass."
          ]
        },
        {
          heading: "Why it matters beyond digits",
          list: [
            "A model that will meet real inputs should be tested on shifted, rotated and degraded inputs, not only on a clean test set.",
            "An explanation that needs no access to the model's internals, such as covering part of the input, can be applied to any model a team is asked to trust.",
            "A model small enough to run on the device needs no server, no network call and sends no data anywhere."
          ]
        }
      ]
    },
    {
      id: "mixed",
      group: "ml",
      tags: ["Distribution fitting", "Fat tails", "Mixture models", "Mixed-effects models"],
      glyph: "bakeoff",
      title: "Distributions and mixed-effects models",
      summary: "Fit three distributions to 34 years of daily market returns and count the large days each one missed. Then a mixed-effects model that forecasts a person from two days of data by borrowing strength from everyone else.",
      meta: [
        { label: "Data", value: "Daily futures returns from 1990, and the lme4 sleep study" },
        { label: "Models", value: "Normal, Student t, Gaussian mixture, linear mixed model" },
        { label: "Stack", value: "SciPy, scikit-learn, statsmodels, Plotly" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-mixed",
      intro: [
        "Most mistakes in applied statistics are mistakes about a distribution: assuming a bell curve where the tails are fat, or assuming every group in the data behaves alike. This page works through both with real data, and every chart can be changed.",
        "The first half fits three models to daily returns and tests them on later days they never saw. The second half is a mixed-effects model, the standard tool for data that comes in groups, where some groups have plenty of history and some have almost none."
      ],
      sections: [
        {
          heading: "How it is built",
          list: [
            "Each distribution is fitted by maximum likelihood on the first 70% of days and scored on the last 30% by out-of-sample log-likelihood.",
            "The two-regime model is a mixture of two normals fitted by expectation maximisation: a calm state and a turbulent one.",
            "The mixed model is Reaction ~ Days + (Days | Subject): a line for the average person, plus an intercept and slope offset for each individual, fitted by restricted maximum likelihood.",
            "It is compared with one line for everyone and with a separate line per person, each trained on the first few days and scored on the rest."
          ]
        },
        {
          heading: "Where this is used",
          list: [
            "Risk limits, safety stock and service levels all depend on the tail of a distribution, which is exactly where a normal assumption fails.",
            "Forecasting many products, stores or customers at once, where new ones have little history, is a mixed-model problem.",
            "A/B tests and surveys with repeated measurements per user need random effects, or their confidence intervals are too narrow."
          ]
        }
      ]
    },
    {
      id: "attention",
      group: "forecast",
      tags: ["Transformer", "Attention maps"],
      glyph: "attention",
      title: "Transformers: what attention looks at",
      summary: "A Transformer trained on the same forecasting task, opened up to show which past months it reads before it predicts.",
      meta: [
        { label: "Data", value: "US industrial production, monthly" },
        { label: "Model", value: "Encoder-only Transformer" },
        { label: "Stack", value: "Keras on JAX, Optuna, Plotly" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-attention",
      intro: [
        "An LSTM reads a series one month at a time and has to carry what matters forward in its memory. A Transformer drops that constraint. Through self-attention, every month in the window can look directly at every other month and decide how much weight to give it.",
        "That design is why Transformers took over language modelling. Whether it helps on a short macroeconomic series is a separate question, so this model went through exactly the same tuning and walk-forward test as the others. The attention weights are then read back out, which gives something most neural networks don't offer: a view of what the model was looking at."
      ],
      sections: [
        {
          heading: "How the model is built",
          list: [
            "Each month's growth rate is projected into a vector, and a learned position vector is added so the model knows the order.",
            "Multi-head self-attention lets every month weigh every other month. Several heads look for different patterns at once.",
            "A small feed-forward layer follows, with residual connections and layer normalisation around both.",
            "The final month's representation is read out as twelve numbers: the forecast."
          ]
        },
        {
          heading: "Reading attention with care",
          text: "Attention weights show where information flowed in one layer. They are a useful window and they are not a full explanation of the forecast. I use them to check the model is doing something sensible, such as weighting recent months, and to spot when it isn't."
        },
        {
          heading: "Credit",
          text: "The order of study here follows the attention and Transformer path in the advanced section of Jason Brownlee's Machine Learning Mastery: attention first, then the Transformer built from it. The implementation and experiments are my own."
        }
      ],
      code: {
        caption: "The Transformer encoder, from lab/experiments.py",
        text: "d = p[\"d_model\"]\nx = positions_layer()(layers.Dense(d)(inp))          # embed, then add position\nfor _ in range(p[\"blocks\"]):\n    attention = layers.MultiHeadAttention(num_heads=p[\"heads\"],\n                                          key_dim=d // p[\"heads\"],\n                                          dropout=p[\"dropout\"])\n    a, scores = attention(x, x, return_attention_scores=True)\n    x = layers.LayerNormalization()(layers.Add()([x, a]))\n    f = layers.Dense(d)(layers.Dense(2 * d, activation=\"relu\")(x))\n    x = layers.LayerNormalization()(layers.Add()([x, f]))\nATTENTION[\"probe\"] = keras.Model(inp, scores)       # read the weights back out\nx = layers.Flatten()(layers.Cropping1D((lookback - 1, 0))(x))"
      }
    },
    {
      id: "diffusion",
      group: "forecast",
      tags: ["DDPM", "TimeGrad", "CRPS"],
      glyph: "diffusion",
      title: "Diffusion models for forecast uncertainty",
      summary: "Generative models that turn noise into plausible futures: a conditional diffusion model for one series, and TimeGrad for several markets at once. Scored on how honest the uncertainty is.",
      meta: [
        { label: "Data", value: "US industrial production, monthly" },
        { label: "Model", value: "Conditional DDPM, and TimeGrad (autoregressive diffusion)" },
        { label: "Stack", value: "Keras on JAX, NumPy, Plotly" },
        { label: "Type", value: "Lab project, public data" }
      ],
      demo: "lab-diffusion",
      intro: [
        "A point forecast answers one question: where is the series most likely to go? Decisions usually need a second answer: how wrong could that be? Diffusion models, the method behind modern image generators, offer a way to learn the whole distribution of futures.",
        "The model is trained on one task. Take a real 12-month path, add a known amount of noise, and predict the noise. Once it can do that at every noise level, it can start from pure noise and remove it step by step, guided by recent history, until a plausible path remains. Do that two hundred times and you have a forecast distribution."
      ],
      sections: [
        {
          heading: "What makes this hard on one series",
          list: [
            "Image models learn from millions of examples. A single monthly series offers a few hundred windows, each with exactly one future.",
            "A flexible network can memorise those futures and become falsely confident. Its ranges come out far too narrow.",
            "The fix is restraint: a small network, a limited number of training passes, and optionally a shorter or deliberately blurred history. Which combination to use was decided on the validation years.",
            "The test is calibration. A 90% range should contain the outcome about nine times in ten."
          ]
        },
        {
          heading: "Credit",
          text: "Machine Learning Mastery's advanced section covers generative modelling through GANs. Diffusion is the approach that has largely succeeded them, so I used it here. The implementation and experiments are my own."
        }
      ],
      code: {
        caption: "One denoising step, from lab/diffusion.py",
        text: "eps = model.predict([x, cond, time_features(t)])     # the noise the model sees in x\nab, ab_prev = ALPHA_BAR[t - 1], ALPHA_BAR[t - 2]\n# estimate the clean path, keep it in a sane range, then step towards it\nx0 = np.clip((x - np.sqrt(1 - ab) * eps) / np.sqrt(ab), -CLIP, CLIP)\nmean = (np.sqrt(ab_prev) * BETA[t - 1] * x0\n        + np.sqrt(1 - BETA[t - 1]) * (1 - ab_prev) * x) / (1 - ab)\nvar = BETA[t - 1] * (1 - ab_prev) / (1 - ab)\nx = mean + np.sqrt(var) * rng.standard_normal(x.shape)"
      }
    }
  ],

  /* Tiles on the Projects page that open a full page of their own. */
  advancedLinks: [
    { route: "macro", group: "quant", glyph: "macro", title: "Macro dashboard", summary: "Money supply, the yield curve and its inversions, jobs, consumer and producer prices, debt and gold. Read through the debt-cycle and debasement lenses.", tags: ["M2", "Yield curve", "CPI and PPI", "Recession model"] },
    { route: "markets", group: "quant", glyph: "macro", title: "Markets dashboard", summary: "Futures and currencies: every strategy scored against buy and hold with the winners replayed day by day, a trend filter backtested over 35 years, a momentum map of world indices, and a swarm of pattern-reading agents.", tags: ["Futures", "Strategy simulation", "World momentum map", "Trend filter backtest", "Multi-agent backtest"] },
    { href: "layoff-index/", group: "quant", glyph: "layoffs", title: "Hire/Fire index", summary: "Layoff notices filed by US tech and finance employers since 1988, set against hiring, job postings, share prices, credit and company filings. It plays through time, scores who has the upper hand, and reads whether cuts look like a pivot or a pullback.", tags: ["Layoff notices", "Hiring and postings", "Company filings", "Refreshed weekly"] },
    { href: "chip-supply-chain/", group: "quant", glyph: "chips", title: "Chip supply chain", summary: "Where chips and the materials behind them travel, who is selling, where stock is building and what it does to prices, from public data. A scorecard answers ten questions about the cycle and changes as the page plays through time.", tags: ["Trade flows", "Inventory and sell-through", "TSMC", "Memory", "Refreshed weekly"] },
    { route: "desk", group: "quant", glyph: "ai", title: "The agent desk", summary: "Scouts, a head of desk, a risk officer and execution, with a person asked only when it matters. An animated replay, message by message.", tags: ["Multi-agent", "Risk limits", "Human sign-off"] },
    { route: "agent", group: "quant", glyph: "agent", title: "Trading agents against buy and hold", summary: "A deep momentum network on 33 futures markets over nearly twenty-two years, and an online-learning agent on four. Where each beats buying and holding, and where it does not.", tags: ["Deep momentum", "Sharpe loss", "Online learning"] },
    { route: "ops", group: "eng", glyph: "flow", title: "MLOps and AI Ops", summary: "The MLOps concepts animated and explained, three lifecycles side by side, and a live monitor run on a neglected model.", tags: ["CI/CD/CT", "Monitoring", "ML test score"] }
  ],

  groups: [
    { id: "forecast", title: "Time-series forecasting", text: "From baselines to foundation-model ideas: understand uncertainty, adaptation and the decision a forecast serves." },
    { id: "vision", title: "Computer vision", text: "Trained local networks and illustrated research: generate, recognise, segment, track and reconstruct." },
    { id: "ai", title: "AI systems", text: "Agents, retrieval and orchestration systems." },
    { id: "quant", title: "Quantitative modelling and trading", text: "Scenario models, macro data and trading systems, tested on public data." },
    { id: "ml", title: "Machine learning methods", text: "Real models trained on public data. Every number comes from code that ships with this site." },
    { id: "eng", title: "Data engineering and operations", text: "Getting data in, getting models out, and keeping both healthy." }
  ],

  macro: {
    lede: "The handful of series that set the weather for every forecast and every market: money, rates, jobs, prices, debt and gold. Each chart is drawn from public data and each claim on the page is computed from it.",
    note: "Public US data to August 2026. Research, not investment advice."
  },

  desk: {
    lede: "A trading desk run as a team of agents. Scouts read the market, a head of desk weighs their views, a risk officer checks the book, execution trades it, and a person is asked only when a rule says the moment matters.",
    note: "An animated replay of a simulation on historical futures data. It places no trades and is not investment advice."
  },

  agent: {
    lede: "Twenty-seven small models learn from every trading day, and an allocator keeps moving capital towards the ones that have been right lately. This page is the full record of what it did, including the part where it lost.",
    note: "A simulation on historical futures data. It is not investment advice, it places no trades, and past results say little about future ones.",
    flow: [
      { label: "Observe", detail: "Each evening the agent reads the day's returns for the four markets and updates its signals: trend over one, three and twelve months, short-term reversal, relative value between related markets, and whether volatility is rising." },
      { label: "Predict", detail: "Each of the 27 models turns those signals into an expected next-day return for every market, using the weights it has learned so far." },
      { label: "Act", detail: "Predictions become positions, sized so that each market carries similar risk. Positions change gradually to keep trading costs down." },
      { label: "Score", detail: "The next day every model is marked against what actually happened, after costs, whether or not it was given any capital." },
      { label: "Reweight", detail: "Capital shifts towards the models with better recent paper results and away from the rest. Old results fade with a one-year half-life, so the agent can change its mind." },
      { label: "Guard", detail: "The whole book is scaled to a 10% volatility target, and risk is halved while the agent sits more than 8% below its peak." }
    ],
    design: [
      "The 27 models differ in what they look at (trend, reversion, or everything), how fast they learn (a half-life of three months, one year or four years) and how sceptical they are of their own estimates.",
      "Each model is an online ridge regression. It never sees the future: the position for a day uses only what was known the evening before.",
      "The allocator is a multiplicative-weights rule, a standard method from online learning with a known bound on how far it can trail the best single model in hindsight.",
      "It spends 2019 watching and learning, and trades from 2020. Trading costs one basis point of the notional traded."
    ]
  },

  ops: {
    lede: "Building the model is the short part. Operations is the rest: releasing it safely, keeping its data healthy, and knowing when it has stopped working.",
    intro: "Three lifecycles run at once in any machine learning system: the software, the data and the model. Most production failures happen where one of them was treated as an afterthought. Select a stage in each to see what it has to deliver.",
    cycles: [
      {
        heading: "Software development lifecycle",
        text: "The same discipline as any other software, with one addition: the behaviour depends on data as well as code.",
        stages: [
          { label: "Plan", detail: "Name the decision the system supports, who owns it, how success is measured and what an error costs. Without these there is nothing to test against." },
          { label: "Design", detail: "Fix the interfaces first: what goes in, what comes out, how fast, and what happens when the model is unavailable. Agree data contracts with the teams that supply the inputs." },
          { label: "Build", detail: "Code, configuration and the reference to the training data are versioned together, so any result can be rebuilt. Small changes, reviewed by a second person." },
          { label: "Test", detail: "Unit tests for the code, checks on the data, and tests of the model against its baseline. One test confirms the served model gives the same answers as the trained one." },
          { label: "Release", detail: "Staged. Run in shadow beside the current system, then to a small share of traffic, then to everyone. Every release can be rolled back in one step." },
          { label: "Operate", detail: "Service targets for latency and errors, an on-call owner, and a review after every incident that changes something." }
        ]
      },
      {
        heading: "Data lifecycle",
        text: "Data is an asset with an owner, a cost and an end of life. Models inherit every weakness in it.",
        stages: [
          { label: "Source", detail: "Know where each input comes from, who owns it, what the terms of use are and whether it contains personal data. Unowned data does not go into a production model." },
          { label: "Ingest", detail: "Validate at the door: schema, ranges, completeness and freshness. A failed check stops the pipeline and tells someone, instead of passing bad data downstream." },
          { label: "Store", detail: "One governed copy with access controls and lineage, so anyone can see what was derived from what." },
          { label: "Prepare", detail: "Cleaning and feature logic written once and shared between training and serving. A feature computed two ways is a bug waiting for a date." },
          { label: "Use", detail: "Training sets are snapshots with a version. Every prediction can be traced back to the data and model that produced it." },
          { label: "Retire", detail: "Retention periods are set at the start. Data is archived or deleted on schedule, and models trained on withdrawn data are flagged for retraining." }
        ]
      },
      {
        heading: "Model lifecycle",
        text: "The loop that MLOps exists to automate. Each pass should be cheaper than the last.",
        stages: [
          { label: "Frame", detail: "Turn the business question into a prediction target, a metric and a baseline. Decide in advance what result would stop the work." },
          { label: "Experiment", detail: "Track every run: data version, code version, settings, seed and score. An experiment that can't be reproduced didn't happen." },
          { label: "Validate", detail: "Walk-forward on data from after the training period, against the baseline, across seeds. Review by someone who didn't build it." },
          { label: "Package", detail: "Weights, preprocessing and dependencies in one versioned artefact, registered with its validation evidence." },
          { label: "Deploy", detail: "The registered artefact goes through the same staged release as any other software change." },
          { label: "Monitor", detail: "Watch inputs for drift and outputs for error as outcomes arrive. Alert thresholds are agreed before launch." },
          { label: "Retrain", detail: "Triggered by the monitor or the calendar, run by the pipeline, and promoted only if the new model beats the one in service." }
        ]
      }
    ],
    gates: {
      heading: "Where the three meet",
      text: "Each lifecycle asks its own question at the same three moments. A release needs a yes from all of them.",
      table: [
        { gate: "Before building", software: "Is there a decision owner and a measure of success?", data: "Is the data owned, documented and permitted for this use?", model: "Is there a baseline to beat?" },
        { gate: "Before release", software: "Do the tests pass, and can we roll back?", data: "Do the checks pass at ingestion, on live data?", model: "Does it beat the baseline out of sample, and does serving match training?" },
        { gate: "In operation", software: "Are latency and errors inside their targets?", data: "Has an input gone stale, changed meaning or drifted?", model: "Is accuracy holding, and what triggers a retrain?" }
      ]
    },
    compare: {
      heading: "MLOps and AI Ops",
      text: "Running a forecasting model and running a system built on a large language model share a skeleton and differ in almost every detail. AI Ops here means operating AI systems in production. The same term is also used for applying AI to IT operations, which is a different subject.",
      table: [
        { row: "What is versioned", ml: "Code, a data snapshot, feature definitions and model weights.", ai: "Prompts, the retrieval index, the model version, tool definitions and guardrail rules." },
        { row: "How it is tested", ml: "Backtests and walk-forward validation against a baseline, plus data tests.", ai: "A fixed evaluation set with graded answers, regression tests on every prompt change, and adversarial cases." },
        { row: "What is monitored", ml: "Input drift, forecast error as outcomes arrive, data freshness.", ai: "Answer quality on sampled traffic, whether answers are grounded in sources, latency and cost per request." },
        { row: "How it is released", ml: "Shadow run, then a staged rollout, with the old model kept ready.", ai: "Prompt and model changes behind flags, tried on a small group first, with instant rollback." },
        { row: "How it usually fails", ml: "Quietly. The world changes and accuracy erodes with no error raised.", ai: "Confidently. A fluent wrong answer, or a provider update that shifts behaviour overnight." },
        { row: "What drives cost", ml: "Training and retraining compute.", ai: "Tokens per request, multiplied by traffic." }
      ]
    },
    ladder: {
      heading: "How mature is the practice?",
      text: "A team moves up one rung at a time. Skipping a rung means automating a process nobody understands yet.",
      steps: [
        { title: "Manual", text: "Models are built in notebooks and handed over. Releases are rare events. Nothing is monitored after launch." },
        { title: "Repeatable", text: "Training is a pipeline that anyone can run. Data and models are versioned. Validation follows a standard." },
        { title: "Automated", text: "Changes are tested and released automatically. Monitoring triggers retraining, and a new model is promoted only when it beats the one in service." }
      ]
    },
    monitor: {
      heading: "Monitoring in practice",
      text: "This is the LSTM from the deployment project, trained on data to December 1989 and then left alone, as a neglected production model would be. Your browser reruns it for every month from 1990 to 2003 and applies the two checks a monitor would run."
    },
    evidence: {
      heading: "Where to see it in this site's own code",
      items: [
        { text: "A test that fails the build if the served model stops matching its training-time forecasts.", project: "deploy" },
        { text: "Data preparation that validates its inputs and stops on a failed check.", project: "validation" },
        { text: "Every tuning trial recorded with its settings, score and duration.", project: "tuning" },
        { text: "Three seeds for every neural network, so one lucky run can't pass as a result.", project: "bakeoff" }
      ]
    }
  },

  aiChoices: {
      heading: "AI orchestration: RAG, fine-tuning, or neither",
      text: "Most business uses of large language models are a retrieval problem before they are a modelling problem. I start with the cheapest approach that could work and move up only when the evaluation says so.",
      table: [
        { approach: "Prompting", when: "The model already knows enough and needs steering: clear instructions, a few examples, a fixed output format.", watch: "It has no knowledge of your own documents." },
        { approach: "Retrieval (RAG)", when: "Answers must come from your own documents, which change, and people need to see the sources.", watch: "Quality is capped by retrieval. Chunking and evaluation matter more than the choice of model." },
        { approach: "Fine-tuning", when: "You need a consistent style, format or narrow skill that prompting can't hold, or a smaller and cheaper model for a fixed task.", watch: "Needs clean training examples and re-tuning as things change. It does not keep facts current." },
        { approach: "Tools and agents", when: "The task needs actions or calculations: query a database, run a forecast, file a ticket.", watch: "More steps mean more ways to fail. Log every step and limit what it can do." }
      ],
      stages: [
        { label: "Ingest", detail: "Collect the documents, with their owners and permissions. Decide what is in scope before anything is indexed." },
        { label: "Chunk", detail: "Split documents into passages that are specific and still make sense alone. Poor chunking is the most common cause of poor answers." },
        { label: "Embed and index", detail: "Represent each passage so it can be searched by meaning and by keyword." },
        { label: "Retrieve", detail: "Find the candidate passages for a question, then rerank them so the best few go forward." },
        { label: "Generate", detail: "The language model answers from the retrieved passages only, and cites them." },
        { label: "Evaluate", detail: "Score retrieval and answers against a fixed set of real questions. Every change is measured against it." }
      ],
      close: "Before building any of this I want a fixed set of real questions with known good answers. Without it, improvement is a matter of opinion."
    },

  modelReview: {
      heading: "What I ask in a model review",
      items: [
        { text: "Does it beat the naive baseline out of sample?", project: "bakeoff" },
        { text: "Was it validated walking forward, with no future data in training?", project: "validation" },
        { text: "Were the settings chosen on validation data the test never saw?", project: "tuning" },
        { text: "Can someone use it today, and does the served model match the trained one?", project: "deploy" },
        { text: "What does an error cost, who carries it, and how will we know when the model stops working?", project: null }
      ]
    },

  leadership: {
    lede: "How to set up a data team: the capabilities it needs, the roles that provide them, the ways to organise them, and the order to build in. Each part is summarised from published guidance and names its source.",

    capabilities: {
      heading: "The capabilities you need",
      text: "A data team is a set of capabilities before it is a set of job titles. A small team covers several with one person. A large one has a group for each. What matters is that none is missing.",
      items: [
        { title: "Data platform and engineering", text: "Getting data in and keeping it available: ingestion, core datasets, pipelines and warehouse performance.", roles: "Data engineer", source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "Data modelling and transformation", text: "Turning raw data into clean, tested, documented datasets that everyone starts from.", roles: "Analytics engineer", source: "dbt Labs", url: "https://www.getdbt.com/what-is-analytics-engineering/" },
        { title: "Analytics and reporting", text: "Answering questions and tracking the business through reports, dashboards and analysis.", roles: "Data analyst, BI analyst", source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "Data science and machine learning", text: "Statistical and machine learning models that predict, forecast and optimise.", roles: "Data scientist", source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "ML engineering and operations", text: "Putting models into production and keeping them there: deployment, scheduling, monitoring, retraining.", roles: "Machine learning engineer", source: "Google Cloud", url: "https://cloud.google.com/learn/certification/machine-learning-engineer" },
        { title: "Governance, quality and security", text: "Named accountability for each group of data, with definitions, access rules and quality checks that are actually applied.", roles: "Data owner, data steward, data custodian", source: "UK Government", url: "https://www.gov.uk/government/publications/data-ownership-in-government/data-ownership-model" },
        { title: "Data products", text: "Treating data as a product: something reusable, trustworthy and easy to find, built for the people who use it.", roles: "Data product manager", source: "Dehghani, data mesh principles", url: "https://martinfowler.com/articles/data-mesh-principles.html" },
        { title: "Translation and adoption", text: "Choosing the business problems worth solving, and making sure the result is used. Domain knowledge is the scarce skill here.", roles: "Analytics translator", source: "McKinsey", url: "https://www.mckinsey.com/capabilities/quantumblack/our-insights/analytics-translator" },
        { title: "Leadership and standards", text: "Strategy, priorities, and one standard way of running projects so that teams can share work and learn from each other.", roles: "Head of data, team lead, project lead", source: "Microsoft, Team Data Science Process", url: "https://learn.microsoft.com/en-us/azure/architecture/data-science-process/roles-tasks" }
      ]
    },

    chain: {
      heading: "How the capabilities fit together",
      text: "Follow one piece of data from its source to a decision. Each step depends on the one before it, which is why teams that hire modellers before they have foundations struggle.",
      stages: [
        { label: "Collect", detail: "Data engineering lands data from source systems and keeps it flowing." },
        { label: "Model", detail: "Analytics engineering cleans, tests and documents it into shared datasets." },
        { label: "Govern", detail: "Owners and stewards define what it means, who may use it and how good it must be." },
        { label: "Analyse", detail: "Analysts report on it. Data scientists build models on it." },
        { label: "Operate", detail: "ML engineers run those models in production and watch them." },
        { label: "Adopt", detail: "Product managers and translators get the result into the decisions it was built for." }
      ]
    },

    team: {
      heading: "The roles that provide them",
      text: "Titles vary between organisations. These are the ones the published guidance agrees on.",
      rolesNote: "Each definition is summarised from the source named on its card. The wording is mine; follow the link for the original.",
      roles: [
        { title: "Data scientist", text: "Turns a business question into a statistical or machine learning model, develops the algorithms, and forecasts outcomes that inform strategy.",
          source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "Machine learning engineer", text: "Builds, evaluates and optimises models for production, then keeps them healthy: deploying, scheduling, monitoring and retraining. Makes machine learning usable by other teams.",
          source: "Google Cloud, Professional ML Engineer guide", url: "https://cloud.google.com/learn/certification/machine-learning-engineer" },
        { title: "Data engineer", text: "Builds and maintains the data infrastructure: ingestion, core datasets, pipelines and the performance of the warehouse.",
          source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "Analytics engineer", text: "Sits between engineering and analysis. Cleans, transforms, tests and documents data so others can answer their own questions, using software practices such as version control and continuous integration.",
          source: "dbt Labs", url: "https://www.getdbt.com/what-is-analytics-engineering/" },
        { title: "Data analyst", text: "Supports decisions through reporting, data mining and visualisation, working mostly from datasets that are already defined.",
          source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "BI analyst", text: "Focuses on business impact: market and financial reports, dashboards, and spotting problems and opportunities.",
          source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "Data product manager", text: "Looks after a data product: a reusable, trustworthy package of data that people outside the data team can find and use without help.",
          source: "IBM, and Dehghani's data mesh principles", url: "https://martinfowler.com/articles/data-mesh-principles.html" },
        { title: "Data owner", text: "A senior person accountable for a group of data: its meaning, quality and management. Approves changes, tracks how it is used and shared, and limits access to what is sensitive.",
          source: "UK Government data ownership model", url: "https://www.gov.uk/government/publications/data-ownership-in-government/data-ownership-model" },
        { title: "Data steward", text: "Runs a data domain day to day: applies the policies and standards, manages access, keeps the glossary, and finds and fixes quality problems. Reports to the owner.",
          source: "UK Government data ownership model", url: "https://www.gov.uk/government/publications/data-ownership-in-government/data-ownership-model" },
        { title: "Analytics translator", text: "Uses deep domain knowledge to help leaders pick the problems worth solving, then carries each use case through to adoption. Can read model results and spot errors such as overfitting.",
          source: "McKinsey, in Harvard Business Review", url: "https://www.mckinsey.com/capabilities/quantumblack/our-insights/analytics-translator" },
        { title: "Team lead and project lead", text: "A team lead manages a team of data scientists. A project lead runs the daily work of one project: plan, scope, milestones, risks and communication with stakeholders.",
          source: "Microsoft, Team Data Science Process", url: "https://learn.microsoft.com/en-us/azure/architecture/data-science-process/roles-tasks" },
        { title: "Head of data", text: "Sets the data strategy and oversees data management, governance, analytics and security. Runs the whole unit and standardises how its teams work.",
          source: "IBM, and Microsoft's group manager role", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" }
      ]
    },

    models: {
      heading: "Three ways to organise, and when each fits",
      text: "There is no single right structure. It depends on the organisation's size, how mature its data is, and how different its business areas are from each other.",
      table: [
        { model: "Centralised", how: "One team serves every business area.", good: "Consistent methods, shared tooling, no duplicated work.", risk: "Distance from the business. Requests queue up and solutions fit less closely." },
        { model: "Decentralised", how: "Each business area has its own data people.", good: "Deep domain knowledge and fast response.", risk: "The same thing gets built several times, and standards drift apart." },
        { model: "Federated", how: "A central group sets governance, tooling and standards. Embedded teams build for their own areas.", good: "Local speed with shared foundations.", risk: "Needs strong coordination. Without it you get the bureaucracy of one and the drift of the other." }
      ],
      close: [
        "A common path is to start centralised, because the first job is foundations: data quality, governance and a platform people trust. As the function matures, people move out into the business areas and the centre keeps standards, platform and governance.",
        "Data mesh takes the federated idea further: each business domain owns its data and publishes it as a product, on a shared self-serve platform, under governance that is agreed centrally and enforced automatically."
      ],
      source: { label: "Further reading: IBM, How to structure a modern data team", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" }
    },

    setup: {
      heading: "Setting one up, in order",
      text: "The order matters more than the speed. Each step makes the next one cheaper.",
      steps: [
        { title: "Start from the decisions", text: "List the business problems data could help with and rank them by the value of solving them. This is the translator's job, and it comes before any hiring plan.", source: "McKinsey", url: "https://www.mckinsey.com/capabilities/quantumblack/our-insights/analytics-translator" },
        { title: "Name who owns the data", text: "For each group of data, name a senior owner who is accountable for it and a steward who looks after it day to day. Without this, every quality problem is nobody's problem.", source: "UK Government", url: "https://www.gov.uk/government/publications/data-ownership-in-government/data-ownership-model" },
        { title: "Build the foundations first", text: "Ingestion, core datasets and a tested, documented model of the data. dbt Labs' advice is to make an analytics engineer the first hire and follow quickly with an analyst.", source: "dbt Labs, reported by BigDATAwire", url: "https://www.bigdatawire.com/2022/09/14/what-is-an-analytics-engineer-and-when-do-you-need-one" },
        { title: "Add specialists when the work calls for them", text: "Data scientists when questions need prediction, and ML engineers when a model has to run in production and stay healthy.", source: "IBM, Google Cloud", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "Choose a structure, and expect to change it", text: "Centralised, decentralised or federated, chosen for where the organisation is now and revisited as it grows.", source: "IBM", url: "https://www.ibm.com/think/topics/how-to-structure-a-modern-data-team" },
        { title: "Standardise how projects run", text: "One lifecycle, one project structure, shared templates and repositories, so that people can move between projects and work can be reviewed.", source: "Microsoft, Team Data Science Process", url: "https://learn.microsoft.com/en-us/azure/architecture/data-science-process/overview" },
        { title: "Treat what you build as a product", text: "Give each dataset, model and dashboard an owner, users and a measure of success, and make it easy to find and trust.", source: "Dehghani, data mesh principles", url: "https://martinfowler.com/articles/data-mesh-principles.html" }
      ]
    },

    flow: {
      heading: "How a piece of work moves",
      text: "Whatever the team builds, each piece of work passes the same gates. Each has a test, and work that fails goes back or stops.",
      stages: [
        { label: "Frame", detail: "What decision changes, and what is that worth? If nobody can answer, the work stops here." },
        { label: "Baseline", detail: "The simplest method that could work. Everything that follows has to beat it." },
        { label: "Build", detail: "Add complexity one step at a time, and keep only what earns its place." },
        { label: "Validate", detail: "Test it the way it will be used, on data it has not seen." },
        { label: "Ship", detail: "Package it, deploy it and hand over the runbook. Work nobody uses has no value." },
        { label: "Watch", detail: "Monitor inputs and results. Agree in advance what triggers a fix or a rollback." }
      ]
    }
  }
};
