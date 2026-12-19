/* Public or synthetic project stories. Visual sketches are explicitly separate from recorded model outputs. */
window.GUIDED_TOUR_CONTENT = {
  "uncertainty-decisions": {
    "title": "Stock the right amount when demand changes",
    "kind": "forecast",
    "evidence": "Synthetic demand; costs and coverage are calculated in the lab.",
    "steps": [
      {
        "title": "The problem",
        "text": "A point forecast alone cannot tell a planner how much safety stock to hold. Missing demand and over-ordering have different costs.",
        "label": "Question",
        "metric": "Balance stock and service"
      },
      {
        "title": "What it sees",
        "text": "The planner receives past demand and errors from earlier forecasts. The next actual demand is withheld until the decision has been made.",
        "label": "Input",
        "metric": "Demand + historical errors"
      },
      {
        "title": "What it calculates",
        "text": "A conformal interval uses past errors to set a buffer. The adaptive version changes its error target after observing whether recent outcomes were covered.",
        "label": "Mechanism",
        "metric": "Fixed versus adaptive buffer"
      },
      {
        "title": "The decision",
        "text": "Choose the interval coverage target and shortage cost, then compare ordered units, realised shortages, leftover stock and total cost on the same demand path.",
        "label": "Success measure",
        "metric": "Shortage + holding cost"
      },
      {
        "title": "Where it fails",
        "text": "A sudden shift can break yesterday’s calibration. A wider interval may cover more demand but can also create expensive leftover stock.",
        "label": "Failure check",
        "metric": "Coverage after a shift"
      }
    ],
    "conclusion": "Choose the policy using both service and stock cost. The narrowest interval and the highest coverage need not produce the best decision.",
    "limit": "Conformal coverage is not an unconditional guarantee under arbitrary temporal drift. These scenarios illustrate the trade-off."
  },
  "forecast-frontier": {
    "title": "Choose a forecasting mechanism for the change you face",
    "kind": "forecast",
    "evidence": "Five research mechanisms, teaching sketches and separately labelled official model runs.",
    "steps": [
      {
        "title": "The problem",
        "text": "Demand can change because its trend moves, its seasonal cycle changes, another series moves or an announced event occurs.",
        "label": "Question",
        "metric": "What changed?"
      },
      {
        "title": "What it sees",
        "text": "All teaching comparisons use the same observed history, forecast horizon and held-out demand. External inputs are visible only where the method supports them.",
        "label": "Input",
        "metric": "Same history and horizon"
      },
      {
        "title": "What it calculates",
        "text": "FreTA adapts spectral behaviour; Fit2Mix combines local operators; TimeH2O uses a pretrained forecasting prior; Chronos-2 reads related series; TimeOmni-o1 couples numeric and language reasoning.",
        "label": "Mechanism",
        "metric": "Different assumptions"
      },
      {
        "title": "The decision",
        "text": "Switch scenarios and models. Inspect the mechanism, absolute error, interval and stock decision cost together before selecting a candidate.",
        "label": "Success measure",
        "metric": "Error + decision cost"
      },
      {
        "title": "Where it fails",
        "text": "A useful mechanism can still fail: a misleading event note, unrelated covariate or regime change can worsen the result. A teaching sketch is not the research checkpoint.",
        "label": "Failure check",
        "metric": "Wrong context or shifted regime"
      }
    ],
    "conclusion": "Match the method to information actually available at decision time, then test it against a simple baseline on matching dates.",
    "limit": "The small examples do not establish a general ranking. Official runs are labelled separately; unavailable weights are not replaced by invented model results."
  },
  "vision-frontier": {
  "title": "From a road image to a reviewable detection",
  "kind": "vision",
  "evidence": "Real JAAD dashcam footage and recorded CPU detector predictions; a separate synthetic braking experiment.",
  "steps": [
    {
      "title": "The problem",
      "text": "A road scene contains people, cars and occlusions. A useful viewer makes the detector’s observations and missed objects inspectable.",
      "label": "Question",
      "metric": "Which road users were seen?"
    },
    {
      "title": "What it sees",
      "text": "The detector receives real video frames. The website replays saved model outputs at their original sample times; human annotations are a separate optional overlay.",
      "label": "Input",
      "metric": "Real pixels + dated predictions"
    },
    {
      "title": "What it calculates",
      "text": "A pretrained object detector predicts classes, boxes and scores. The browser filters those real outputs and tests whether a box’s bottom-centre point is inside your marked image region.",
      "label": "Mechanism",
      "metric": "Image → boxes → filter"
    },
    {
      "title": "The decision",
      "text": "Change the score threshold, step through frames or add an illustrative observation delay. Inspect flagged objects and labelled pedestrians before trusting a detection. The separate simulator lets you vary speed and braking.",
      "label": "Success measure",
      "metric": "Inspect the evidence behind a flag"
    },
    {
      "title": "Where it fails",
      "text": "Small or occluded people can be missed, and detections may flicker. A box in an image region does not establish distance, collision probability or the braking action required.",
      "label": "Failure check",
      "metric": "Missed objects and uncertain geometry"
    }
  ],
  "conclusion": "Real pixels reveal failure cases that a clean animation cannot. Keep the raw footage, predicted boxes and human labels available together.",
  "limit": "Recorded object detection is separate from the synthetic braking controller. This page does not claim a validated autonomous-driving system."
},
  "ai-systems": {
    "title": "Follow a question through an accountable agent team",
    "kind": "pipeline",
    "evidence": "Browser workflow demonstration with local examples and recorded or local calculations.",
    "steps": [
      {
        "title": "The problem",
        "text": "A complex question may need evidence, a forecast and a check before someone can rely on its answer.",
        "label": "Question",
        "metric": "Answer a multi-step request"
      },
      {
        "title": "What it sees",
        "text": "The orchestrator sees the request and each worker’s explicit role. The message log exposes what was passed between them.",
        "label": "Input",
        "metric": "Request + roles + evidence"
      },
      {
        "title": "What it calculates",
        "text": "Retrieval finds evidence, the analyst interprets it, the forecaster produces the numerical result and the checker compares it with the required conditions.",
        "label": "Mechanism",
        "metric": "Route and check work"
      },
      {
        "title": "The decision",
        "text": "Watch a scenario unfold, pause a message, and inspect which steps can run automatically and which require a person’s sign-off.",
        "label": "Success measure",
        "metric": "Traceable answer"
      },
      {
        "title": "Where it fails",
        "text": "More agents do not guarantee better answers. Missing evidence, shared mistakes and unchecked hand-offs can propagate through the whole team.",
        "label": "Failure check",
        "metric": "Unsupported hand-off"
      }
    ],
    "conclusion": "Use multiple agents when responsibilities can be separated and checked. Make the evidence and escalation path visible.",
    "limit": "Animated messages explain the architecture; they do not imply a live autonomous LLM service is running."
  },
  "forecasting": {
    "title": "Turn demand history into a planning decision",
    "kind": "forecast",
    "evidence": "Public or synthetic examples; each chart identifies its data and method.",
    "steps": [
      {
        "title": "The problem",
        "text": "A planner needs an estimate of future activity early enough to adjust capacity or stock.",
        "label": "Question",
        "metric": "Plan capacity and stock"
      },
      {
        "title": "What it sees",
        "text": "The model receives dated observations. Seasonality, trend and special events are possible signals, not knowledge of the future.",
        "label": "Input",
        "metric": "Dated observations"
      },
      {
        "title": "What it calculates",
        "text": "The forecast carries patterns forward and compares the result with a baseline. An error range expresses what remains uncertain.",
        "label": "Mechanism",
        "metric": "Trend + seasonal patterns"
      },
      {
        "title": "The decision",
        "text": "Change the planning assumptions and see the expected path and range. Decide which action still works when the outcome is different from the centre line.",
        "label": "Success measure",
        "metric": "Action under uncertainty"
      },
      {
        "title": "Where it fails",
        "text": "A smooth historical fit may miss a turning point. A model should be assessed at the dates when its forecasts would actually have been used.",
        "label": "Failure check",
        "metric": "Turning points"
      }
    ],
    "conclusion": "Use the forecast to compare actions and keep a dated record of what the model predicted before the outcome arrived.",
    "limit": "An illustrative forecast is not a guarantee of demand or a claim about any employer’s operations."
  },
  "scenarios": {
    "title": "See which assumptions change the decision",
    "kind": "forecast",
    "evidence": "Simulated scenarios with explicitly adjustable assumptions.",
    "steps": [
      {
        "title": "The problem",
        "text": "A single scenario hides how many different futures remain possible.",
        "label": "Question",
        "metric": "Plan across futures"
      },
      {
        "title": "What it sees",
        "text": "The model receives starting conditions, assumptions and uncertainty ranges chosen by the reader.",
        "label": "Input",
        "metric": "Assumptions + ranges"
      },
      {
        "title": "What it calculates",
        "text": "Many paths are sampled from those assumptions. Their spread shows uncertainty and sensitivity reveals which inputs drive it.",
        "label": "Mechanism",
        "metric": "Simulate many paths"
      },
      {
        "title": "The decision",
        "text": "Move an assumption and compare the distribution of outcomes. Look for a decision that remains useful across several plausible futures.",
        "label": "Success measure",
        "metric": "Robustness of an action"
      },
      {
        "title": "Where it fails",
        "text": "Sampling many futures cannot fix a missing driver or an unrealistic relationship between inputs.",
        "label": "Failure check",
        "metric": "Misspecified assumptions"
      }
    ],
    "conclusion": "The useful output is the range of decisions supported by the assumptions, not the most attractive simulated path.",
    "limit": "These are conditional scenarios, not probabilities learned from every possible future."
  },
  "pipelines": {
    "title": "Make the data ready before the model needs it",
    "kind": "pipeline",
    "evidence": "Illustrative data workflow; no private operational records.",
    "steps": [
      {
        "title": "The problem",
        "text": "A good model is unusable if the data arrives late, changes meaning or is duplicated.",
        "label": "Question",
        "metric": "Reliable, timely inputs"
      },
      {
        "title": "What it sees",
        "text": "The pipeline receives source records and a schema that defines their expected fields and types.",
        "label": "Input",
        "metric": "Records + schema"
      },
      {
        "title": "What it calculates",
        "text": "Ingest, validate, transform and publish stages pass data forward. Checks and dependencies determine whether a stage is safe to release.",
        "label": "Mechanism",
        "metric": "Validation → transform → publish"
      },
      {
        "title": "The decision",
        "text": "Follow a run through the graph, inspect failures and see how retries and quality gates keep downstream consumers informed.",
        "label": "Success measure",
        "metric": "Freshness and quality"
      },
      {
        "title": "Where it fails",
        "text": "A technically successful job can still publish misleading data when a definition changes or late records are silently omitted.",
        "label": "Failure check",
        "metric": "Silent semantic change"
      }
    ],
    "conclusion": "Treat data quality and delivery timing as part of the model, with explicit ownership at each boundary.",
    "limit": "The illustrated architecture is a teaching workflow rather than a connection to a production data platform."
  },
  "margin": {
    "title": "Choose a price using demand as well as unit profit",
    "kind": "generic",
    "evidence": "Illustrative pricing experiment; historical career claims are separate from the demo.",
    "steps": [
      {
        "title": "The problem",
        "text": "A higher price improves profit on each sale but can reduce the number of sales.",
        "label": "Question",
        "metric": "Price versus volume"
      },
      {
        "title": "What it sees",
        "text": "The example takes price, unit cost and an assumed demand response. These assumptions determine the trade-off.",
        "label": "Input",
        "metric": "Cost + demand response"
      },
      {
        "title": "What it calculates",
        "text": "Revenue is price times quantity; gross profit is the price-minus-cost margin times quantity.",
        "label": "Mechanism",
        "metric": "Margin × quantity"
      },
      {
        "title": "The decision",
        "text": "Move the price and compare quantity, revenue and profit. The most profitable price is not necessarily the highest price.",
        "label": "Success measure",
        "metric": "Gross profit"
      },
      {
        "title": "Where it fails",
        "text": "A demand curve estimated in one market can fail after a competitor changes price or customers’ preferences shift.",
        "label": "Failure check",
        "metric": "Elasticity changes"
      }
    ],
    "conclusion": "Optimise the business quantity that matters, and test the demand assumptions before relying on the suggested price.",
    "limit": "The worked sketch is synthetic and does not forecast an organisation’s financial results."
  },
  "validation": {
    "title": "Test the forecast as if the future were still unknown",
    "kind": "forecast",
    "evidence": "Public historical forecasting data with dated train, validation and test splits.",
    "steps": [
      {
        "title": "The problem",
        "text": "Randomly mixing time points can let information from the future affect a supposedly historical prediction.",
        "label": "Question",
        "metric": "Avoid future leakage"
      },
      {
        "title": "What it sees",
        "text": "At each forecast origin the model can use only observations available on or before that date.",
        "label": "Input",
        "metric": "Past-only training prefix"
      },
      {
        "title": "What it calculates",
        "text": "Walk-forward validation fits or updates the model on the available prefix, forecasts ahead and scores only the subsequent unseen outcomes.",
        "label": "Mechanism",
        "metric": "Rolling origin tests"
      },
      {
        "title": "The decision",
        "text": "Play through forecast origins and compare model errors with the same baseline, horizon and dates.",
        "label": "Success measure",
        "metric": "Held-out error"
      },
      {
        "title": "Where it fails",
        "text": "Choosing models repeatedly after seeing the test results turns that test into another development set.",
        "label": "Failure check",
        "metric": "Repeated test-set selection"
      }
    ],
    "conclusion": "A realistic evaluation recreates the information and timing constraints of the decision.",
    "limit": "Revised historical data and publication delays can still differ from what a live system would have known."
  },
  "bakeoff": {
    "title": "Find out whether complexity earns its place",
    "kind": "forecast",
    "evidence": "Recorded forecasts from trained models on a shared public dataset.",
    "steps": [
      {
        "title": "The problem",
        "text": "A more complex model may fit better yet make worse forecasts than repeating the latest value.",
        "label": "Question",
        "metric": "Earn the added complexity"
      },
      {
        "title": "What it sees",
        "text": "Within each comparison, candidates share forecast targets and dates. Separate datasets and update protocols stay separate.",
        "label": "Input",
        "metric": "Matching dates and target"
      },
      {
        "title": "What it calculates",
        "text": "Compare simple baselines, ARIMA, neural architectures, frontier methods and TimeGrad; inspect point errors and uncertainty scores appropriate to each test.",
        "label": "Mechanism",
        "metric": "Model-by-model errors"
      },
      {
        "title": "The decision",
        "text": "Play the forecast origins, inspect failure periods and compare aggregate scores before choosing a model.",
        "label": "Success measure",
        "metric": "Performance versus baseline"
      },
      {
        "title": "Where it fails",
        "text": "An average improvement can conceal a severe failure during a turning point, and one series cannot prove universal superiority.",
        "label": "Failure check",
        "metric": "Local wins, broader failures"
      }
    ],
    "conclusion": "Prefer complexity only when it delivers a useful and repeatable advantage over the baseline.",
    "limit": "The model list and exact training procedures are documented in the lab; the tour visual is an illustrative sketch."
  },
  "tuning": {
    "title": "Tune a model without spending the test result",
    "kind": "forecast",
    "evidence": "Recorded grid and Bayesian-search experiments with separate validation data.",
    "steps": [
      {
        "title": "The problem",
        "text": "Hyperparameters affect the model, but searching too many settings can overfit the evaluation itself.",
        "label": "Question",
        "metric": "Use the search budget well"
      },
      {
        "title": "What it sees",
        "text": "The search receives a defined parameter space and scores candidates on validation data.",
        "label": "Input",
        "metric": "Parameter space + validation"
      },
      {
        "title": "What it calculates",
        "text": "Grid search enumerates choices. Bayesian optimisation uses earlier trials to decide which settings are worth evaluating next.",
        "label": "Mechanism",
        "metric": "Compare candidate trials"
      },
      {
        "title": "The decision",
        "text": "Explore the response surface and the trial sequence; compare performance with evaluation cost.",
        "label": "Success measure",
        "metric": "Validation score per trial"
      },
      {
        "title": "Where it fails",
        "text": "Using the test set to guide the search invalidates its role as an independent check. A sharp optimum may not be stable.",
        "label": "Failure check",
        "metric": "Test leakage and unstable optimum"
      }
    ],
    "conclusion": "Choose settings on validation data, freeze the procedure, then evaluate the final model on held-out outcomes.",
    "limit": "A response surface explains these recorded trials, not every possible dataset or random seed."
  },
  "project-macro": {
    "title": "Trace relationships through a small economy model",
    "kind": "forecast",
    "evidence": "Public historical macroeconomic series; descriptive VAR and Okun relationships.",
    "steps": [
      {
        "title": "The problem",
        "text": "Growth, inflation, unemployment and interest rates move together, making isolated interpretations incomplete.",
        "label": "Question",
        "metric": "Understand joint movement"
      },
      {
        "title": "What it sees",
        "text": "The model receives lagged observations of several macro series. The Okun chart pairs output growth with changes in unemployment.",
        "label": "Input",
        "metric": "Lagged public macro series"
      },
      {
        "title": "What it calculates",
        "text": "A vector autoregression relates each series to earlier values of the others. Impulse responses propagate an assumed shock; the scatter replay refits on revealed quarters only.",
        "label": "Mechanism",
        "metric": "VAR + descriptive regression"
      },
      {
        "title": "The decision",
        "text": "Change the shock or replay quarters to inspect how estimated relationships and uncertainty evolve.",
        "label": "Success measure",
        "metric": "Compare response paths"
      },
      {
        "title": "Where it fails",
        "text": "An estimated relationship need not be causal. Revised data, policy changes and limited samples can change the result.",
        "label": "Failure check",
        "metric": "Identification and revision risk"
      }
    ],
    "conclusion": "Use the model to examine a conditional story, and keep the assumptions behind the shock visible.",
    "limit": "Historical association and statistical fit do not establish a policy intervention’s causal effect."
  },
  "deploy": {
    "title": "Make the trained model usable and inspectable",
    "kind": "pipeline",
    "evidence": "A small trained LSTM runs locally in the browser.",
    "steps": [
      {
        "title": "The problem",
        "text": "A notebook result only helps when the same transformation and model can be used reliably at prediction time.",
        "label": "Question",
        "metric": "Serve a reproducible forecast"
      },
      {
        "title": "What it sees",
        "text": "The application receives a selected forecast origin and the observations available to that origin.",
        "label": "Input",
        "metric": "Observed sequence + exported weights"
      },
      {
        "title": "What it calculates",
        "text": "The exported weights and preprocessing run locally to calculate the prediction. The model is not retrained by moving the date slider.",
        "label": "Mechanism",
        "metric": "Local LSTM inference"
      },
      {
        "title": "The decision",
        "text": "Inspect the forecast, its runtime and the deployment path. Compare the output with what happened later.",
        "label": "Success measure",
        "metric": "Prediction + latency + outcome"
      },
      {
        "title": "Where it fails",
        "text": "Training-serving mismatch or changed inputs can produce wrong results even when the service responds successfully.",
        "label": "Failure check",
        "metric": "Data drift and preprocessing mismatch"
      }
    ],
    "conclusion": "Deployment includes reproducible inputs, monitored outputs and a way to replace a failing version.",
    "limit": "Fast browser inference measures this small model, not a production system’s overall latency."
  },
  "rag": {
    "title": "Find evidence that actually answers the question",
    "kind": "retrieval",
    "evidence": "Live local retrieval plus a separate six-passage teaching example.",
    "steps": [
      {
        "title": "The problem",
        "text": "A fluent answer is unreliable when its supporting passage does not contain the needed evidence.",
        "label": "Question",
        "metric": "Find relevant support"
      },
      {
        "title": "What it sees",
        "text": "The retriever sees the query and available passages, not an external knowledge source hidden from the reader.",
        "label": "Input",
        "metric": "Query + indexed passages"
      },
      {
        "title": "What it calculates",
        "text": "Shared-word counts, TF-IDF and BM25 score lexical matches differently. Character trigrams help with spelling variation; rank fusion combines the rankings.",
        "label": "Mechanism",
        "metric": "Score and rank evidence"
      },
      {
        "title": "The decision",
        "text": "Edit the query and top-k, inspect ranked passages and the expected evidence, then compare retrieval hit rates.",
        "label": "Success measure",
        "metric": "Expected passage in top-k"
      },
      {
        "title": "Where it fails",
        "text": "A high retrieval score is not proof that a claim is true. Ambiguous wording or an absent answer should lead to uncertainty or abstention.",
        "label": "Failure check",
        "metric": "No answer in the corpus"
      }
    ],
    "conclusion": "Evaluate retrieval before trusting the answer built on it, and expose the evidence behind every claim.",
    "limit": "The worked corpus and the site-corpus benchmark are separate. Lexical ranking is not semantic verification."
  },
  "sentiment": {
    "title": "Connect customer complaints to a useful action",
    "kind": "retrieval",
    "evidence": "Public labelled reviews and separately labelled forum-comment models.",
    "steps": [
      {
        "title": "The problem",
        "text": "A single average rating hides which product issues are associated with losing a recommendation.",
        "label": "Question",
        "metric": "Prioritise a customer issue"
      },
      {
        "title": "What it sees",
        "text": "The model receives customer text, ratings and labels where available. Individual sentences remain available for inspection.",
        "label": "Input",
        "metric": "Text + observed labels"
      },
      {
        "title": "What it calculates",
        "text": "Aspect, sentiment, stance and emotion methods group different signals; model comparisons show where their predictions differ.",
        "label": "Mechanism",
        "metric": "Aspect and sentiment scoring"
      },
      {
        "title": "The decision",
        "text": "Filter a complaint category, inspect its actual comments and compare its frequency with recommendation outcomes.",
        "label": "Success measure",
        "metric": "Evidence behind a priority"
      },
      {
        "title": "Where it fails",
        "text": "A complaint can correlate with a bad rating without causing it. Sarcasm, selection bias and domain changes can distort classifications.",
        "label": "Failure check",
        "metric": "Bias and ambiguous language"
      }
    ],
    "conclusion": "Use aggregate patterns to choose what to investigate, then inspect the original comments before deciding what to fix.",
    "limit": "Review and forum datasets have different labels and populations; their scores are not interchangeable."
  },
  "vision": {
    "title": "Watch noise become a digit and test what the network uses",
    "kind": "vision",
    "evidence": "Small trained diffusion and classification networks run locally in the browser.",
    "steps": [
      {
        "title": "The problem",
        "text": "Generating an image and recognising one use related representations but solve different tasks.",
        "label": "Question",
        "metric": "Generate and recognise"
      },
      {
        "title": "What it sees",
        "text": "The generator starts with seeded noise and a requested digit. The classifier receives pixels from a drawing or generated sample.",
        "label": "Input",
        "metric": "Noise or drawn pixels"
      },
      {
        "title": "What it calculates",
        "text": "Denoising steps gradually transform noise into a sample. Network blocks and output heads can be disabled or changed to reveal their effect.",
        "label": "Mechanism",
        "metric": "Denoising + learned features"
      },
      {
        "title": "The decision",
        "text": "Play the denoising sequence, edit a layer, inspect the changed sample and compare classification outputs with the same seed.",
        "label": "Success measure",
        "metric": "Controlled layer comparison"
      },
      {
        "title": "Where it fails",
        "text": "An edited network can break the assumptions of its training. A confident classifier may still be wrong on unusual handwriting or generated artefacts.",
        "label": "Failure check",
        "metric": "Out-of-distribution inputs"
      }
    ],
    "conclusion": "Use the same seed or input when comparing layers, so the change can be attributed to the intervention.",
    "limit": "These compact digit models demonstrate the mechanism; they are not general image-generation systems."
  },
  "mixed": {
    "title": "Choose a distribution and share information carefully",
    "kind": "generic",
    "evidence": "Public market returns and a public repeated-measures example.",
    "steps": [
      {
        "title": "The problem",
        "text": "A normal distribution can miss large moves, while a separate model for every person can be unstable with very little data.",
        "label": "Question",
        "metric": "Tails and small samples"
      },
      {
        "title": "What it sees",
        "text": "The first example observes daily returns. The second observes repeated measurements from multiple individuals.",
        "label": "Input",
        "metric": "Returns or repeated measurements"
      },
      {
        "title": "What it calculates",
        "text": "Distribution fits compare tail behaviour. A mixed-effects model combines a shared pattern with an individual adjustment.",
        "label": "Mechanism",
        "metric": "Tail fit + partial pooling"
      },
      {
        "title": "The decision",
        "text": "Inspect extreme-event counts and compare an individual forecast based on sparse observations with one that borrows information from the group.",
        "label": "Success measure",
        "metric": "Prediction and tail checks"
      },
      {
        "title": "Where it fails",
        "text": "A distribution that fits the centre may miss the tails. Partial pooling can mislead if the individuals do not share a meaningful structure.",
        "label": "Failure check",
        "metric": "Misspecified population"
      }
    ],
    "conclusion": "Model the variation relevant to the decision: extreme events and differences between people can matter more than an average fit.",
    "limit": "Fit on one historical sample does not guarantee calibrated risk after the distribution changes."
  },
  "attention": {
    "title": "Inspect which past observations influence the forecast",
    "kind": "forecast",
    "evidence": "Attention weights from a Transformer trained on the site’s forecasting task.",
    "steps": [
      {
        "title": "The problem",
        "text": "A long history contains many observations; the model needs a way to combine information relevant to the current prediction.",
        "label": "Question",
        "metric": "Read a useful part of history"
      },
      {
        "title": "What it sees",
        "text": "The model receives a sequence of past values represented as vectors.",
        "label": "Input",
        "metric": "Sequence representations"
      },
      {
        "title": "What it calculates",
        "text": "Queries compare with keys, scores become weights through softmax, and weighted values pass information to the next representation.",
        "label": "Mechanism",
        "metric": "Query–key weights over values"
      },
      {
        "title": "The decision",
        "text": "Select a query or head and inspect the attention matrix alongside the forecast. Compare recent and seasonal observations.",
        "label": "Success measure",
        "metric": "Attention map + forecast"
      },
      {
        "title": "Where it fails",
        "text": "A large attention weight does not prove causal importance. Different heads or layers can encode different relationships.",
        "label": "Failure check",
        "metric": "Attention is not causality"
      }
    ],
    "conclusion": "Attention shows how information is mixed inside the model; test the effect of changing an input before calling it an explanation.",
    "limit": "The worked arithmetic explains the operation, while the full lab shows the separately trained model’s weights."
  },
  "diffusion": {
    "title": "Generate several plausible futures instead of one line",
    "kind": "forecast",
    "evidence": "Trained conditional diffusion examples with recorded evaluation.",
    "steps": [
      {
        "title": "The problem",
        "text": "A single forecast cannot express asymmetric or multimodal uncertainty about future outcomes.",
        "label": "Question",
        "metric": "Describe a range of futures"
      },
      {
        "title": "What it sees",
        "text": "The generator receives past observations and random noise. Different noise samples allow different future paths.",
        "label": "Input",
        "metric": "History + sampled noise"
      },
      {
        "title": "What it calculates",
        "text": "Learned denoising steps condition the noisy future on the observed history until a complete sample remains.",
        "label": "Mechanism",
        "metric": "Conditional denoising"
      },
      {
        "title": "The decision",
        "text": "Play the steps, inspect many paths and compare interval coverage and scoring against a baseline on matching outcomes.",
        "label": "Success measure",
        "metric": "Coverage and proper scoring"
      },
      {
        "title": "Where it fails",
        "text": "A visually plausible fan can still be badly calibrated. Training on calm periods may underrepresent a changed regime.",
        "label": "Failure check",
        "metric": "Plausibility versus calibration"
      }
    ],
    "conclusion": "Judge generated futures by how honestly their distribution predicts outcomes, not by how attractive the animation looks.",
    "limit": "Individual samples are possibilities, not promises; the numerical evaluation matters more than a smooth fan."
  },
  "macro": {
    "title": "Compare the whole yield curve, not one spread",
    "kind": "forecast",
    "evidence": "Official Treasury observations; missing maturities remain missing.",
    "steps": [
      {
        "title": "The problem",
        "text": "One long-minus-short spread can hide a different shape elsewhere in the yield curve.",
        "label": "Question",
        "metric": "See cross-maturity differences"
      },
      {
        "title": "What it sees",
        "text": "The explorer aligns monthly yields by maturity and date, retaining gaps and identifying the partial final month.",
        "label": "Input",
        "metric": "Aligned Treasury observations"
      },
      {
        "title": "What it calculates",
        "text": "Every long-minus-short pair forms a spread matrix. Curve, pair-scatter and three-dimensional views reveal level, slope, curvature and inversion breadth.",
        "label": "Mechanism",
        "metric": "45 maturity-pair spreads"
      },
      {
        "title": "The decision",
        "text": "Choose maturities, play the history and compare inversion depth and duration with the shape of the rest of the curve.",
        "label": "Success measure",
        "metric": "Depth + duration + breadth"
      },
      {
        "title": "Where it fails",
        "text": "An inversion is a market observation, not a countdown to a recession. Missing maturities and revised economic series limit comparisons.",
        "label": "Failure check",
        "metric": "Incomplete data and causal overreach"
      }
    ],
    "conclusion": "Read inversions in context: which maturities are involved, how deep they are, and how long they persist.",
    "limit": "The last observation date and missing-data policy are shown in the explorer; the snapshot is not a live rate feed."
  },
  "desk": {
    "title": "Compare the agent desk with simple benchmarks",
    "kind": "trading",
    "evidence": "Public historical futures data, recorded backtests and separately labelled browser reconstructions.",
    "steps": [
      {
        "title": "The problem",
        "text": "A strategy can earn more than buy and hold in one window while taking more risk or losing over the full record.",
        "label": "Question",
        "metric": "Return is only one objective"
      },
      {
        "title": "What it sees",
        "text": "The comparison uses dated returns, positions, turnover and explicit costs. Benchmarks share the selected evaluation dates.",
        "label": "Input",
        "metric": "Matching dates + positions + costs"
      },
      {
        "title": "What it calculates",
        "text": "Net returns deduct trading friction; equity compounds those returns; drawdown measures peak-to-trough loss and Sharpe compares return with variability.",
        "label": "Mechanism",
        "metric": "Compound net returns"
      },
      {
        "title": "The decision",
        "text": "Replay the paths and inspect total return, drawdown, turnover and Sharpe together. Explore both the preserved winners and the candidates that lost.",
        "label": "Success measure",
        "metric": "Return, risk and trading cost"
      },
      {
        "title": "Where it fails",
        "text": "Selection after seeing outcomes, reused test periods and underestimated costs can create misleading winners. Zero-volatility cash has undefined Sharpe.",
        "label": "Failure check",
        "metric": "Selection and cost sensitivity"
      }
    ],
    "conclusion": "Keep matched-period winners visible alongside losing tests. A higher return, a smaller drawdown and a higher Sharpe are different claims.",
    "limit": "These are historical experiments, not live forecasts. The new cautious desk candidate has mixed results and is not promoted as a proven improvement."
  },
  "agent": {
    "title": "Does a learning strategy earn its risk?",
    "kind": "trading",
    "evidence": "Public historical futures data, recorded backtests and separately labelled browser reconstructions.",
    "steps": [
      {
        "title": "The problem",
        "text": "A strategy can earn more than buy and hold in one window while taking more risk or losing over the full record.",
        "label": "Question",
        "metric": "Return is only one objective"
      },
      {
        "title": "What it sees",
        "text": "The comparison uses dated returns, positions, turnover and explicit costs. Benchmarks share the selected evaluation dates.",
        "label": "Input",
        "metric": "Matching dates + positions + costs"
      },
      {
        "title": "What it calculates",
        "text": "Net returns deduct trading friction; equity compounds those returns; drawdown measures peak-to-trough loss and Sharpe compares return with variability.",
        "label": "Mechanism",
        "metric": "Compound net returns"
      },
      {
        "title": "The decision",
        "text": "Replay the paths and inspect total return, drawdown, turnover and Sharpe together. Explore both the preserved winners and the candidates that lost.",
        "label": "Success measure",
        "metric": "Return, risk and trading cost"
      },
      {
        "title": "Where it fails",
        "text": "Selection after seeing outcomes, reused test periods and underestimated costs can create misleading winners. Zero-volatility cash has undefined Sharpe.",
        "label": "Failure check",
        "metric": "Selection and cost sensitivity"
      }
    ],
    "conclusion": "Keep matched-period winners visible alongside losing tests. A higher return, a smaller drawdown and a higher Sharpe are different claims.",
    "limit": "These are historical experiments, not live forecasts. The new cautious desk candidate has mixed results and is not promoted as a proven improvement."
  },
  "markets": {
    "title": "Compare strategies on the same dates and costs",
    "kind": "trading",
    "evidence": "Public historical futures data, recorded backtests and separately labelled browser reconstructions.",
    "steps": [
      {
        "title": "The problem",
        "text": "A strategy can earn more than buy and hold in one window while taking more risk or losing over the full record.",
        "label": "Question",
        "metric": "Return is only one objective"
      },
      {
        "title": "What it sees",
        "text": "The comparison uses dated returns, positions, turnover and explicit costs. Benchmarks share the selected evaluation dates.",
        "label": "Input",
        "metric": "Matching dates + positions + costs"
      },
      {
        "title": "What it calculates",
        "text": "Net returns deduct trading friction; equity compounds those returns; drawdown measures peak-to-trough loss and Sharpe compares return with variability.",
        "label": "Mechanism",
        "metric": "Compound net returns"
      },
      {
        "title": "The decision",
        "text": "Replay the paths and inspect total return, drawdown, turnover and Sharpe together. Explore both the preserved winners and the candidates that lost.",
        "label": "Success measure",
        "metric": "Return, risk and trading cost"
      },
      {
        "title": "Where it fails",
        "text": "Selection after seeing outcomes, reused test periods and underestimated costs can create misleading winners. Zero-volatility cash has undefined Sharpe.",
        "label": "Failure check",
        "metric": "Selection and cost sensitivity"
      }
    ],
    "conclusion": "Keep matched-period winners visible alongside losing tests. A higher return, a smaller drawdown and a higher Sharpe are different claims.",
    "limit": "These are historical experiments, not live forecasts. The new cautious desk candidate has mixed results and is not promoted as a proven improvement."
  },
  "ops": {
    "title": "Keep the model useful after launch",
    "kind": "pipeline",
    "evidence": "Interactive process diagrams using illustrative projects and public methods.",
    "steps": [
      {
        "title": "The problem",
        "text": "A model that was good at launch can become unreliable as data, users and operating conditions change.",
        "label": "Question",
        "metric": "Maintain useful predictions"
      },
      {
        "title": "What it sees",
        "text": "Operations needs versioned data, model artefacts, service measurements and delayed outcome labels.",
        "label": "Input",
        "metric": "Versions + signals + outcomes"
      },
      {
        "title": "What it calculates",
        "text": "Quality gates connect software tests, data checks and model evaluation; monitoring compares running behaviour with expected conditions.",
        "label": "Mechanism",
        "metric": "Gates and monitoring"
      },
      {
        "title": "The decision",
        "text": "Follow the process graph, inspect a failed check and decide whether to investigate, roll back, retrain or request approval.",
        "label": "Success measure",
        "metric": "Release, investigate or roll back"
      },
      {
        "title": "Where it fails",
        "text": "Automatic retraining can reproduce a bad label or broken feed. A green uptime signal says nothing about prediction quality.",
        "label": "Failure check",
        "metric": "Automating the wrong response"
      }
    ],
    "conclusion": "Monitor data and decision outcomes as well as the service, and give every alert an owner and an action.",
    "limit": "The process diagrams illustrate responsibilities and gates; they do not operate an external production system."
  },
  "leadership": {
    "title": "Build a team around decisions and delivery",
    "kind": "pipeline",
    "evidence": "Generic organisational examples and linked public delivery methods.",
    "steps": [
      {
        "title": "The problem",
        "text": "A team can produce many models without improving any decision when ownership and adoption are unclear.",
        "label": "Question",
        "metric": "Make useful work reach users"
      },
      {
        "title": "What it sees",
        "text": "The work starts with a user, a decision, available evidence and practical delivery constraints.",
        "label": "Input",
        "metric": "Decision + evidence + constraints"
      },
      {
        "title": "What it calculates",
        "text": "Capabilities map to roles and hand-offs: discovery, data engineering, modelling, deployment and evaluation each need clear ownership.",
        "label": "Mechanism",
        "metric": "Capabilities and responsibilities"
      },
      {
        "title": "The decision",
        "text": "Explore the responsibility map and delivery flow. Choose the smallest useful outcome and define how it will be tested and adopted.",
        "label": "Success measure",
        "metric": "Adoption and measurable value"
      },
      {
        "title": "Where it fails",
        "text": "Unowned hand-offs, vague success measures and a gap between experimentation and operations can stop a technically good project.",
        "label": "Failure check",
        "metric": "Unowned hand-off"
      }
    ],
    "conclusion": "Design the team around the whole path from a decision need to a maintained service, with explicit accountability.",
    "limit": "These are generic examples rather than private organisational structures or staffing details."
  }
};
