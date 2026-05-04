require('dotenv').config();
const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.urlencoded({ extended: true })); // Parse form data
app.use(express.json());
app.use(express.static('public')); // Serve static files
app.set('view engine', 'ejs');

// Routes
app.get('/', (req, res) => {
  res.render('index');
});

app.post('/submit', async (req, res) => {
  try {
    const formData = req.body;
    
    // Construct Prompt
    const prompt = `
You are an expert cognitive health analyst and wellness coach. 
Analyze the following user data and generate a detailed cognitive health report. 
Return the report STRICTLY as a JSON object with the structure shown below. 
Do not include any Markdown wrapping like \`\`\`json or \`\`\`.

User Data:
${JSON.stringify(formData, null, 2)}

Required JSON Structure:
{
  "overallScore": {
    "score": "A number between 0 and 100",
    "ratingLevel": "Excellent (85-100), Good (70-84), Needs Attention (50-69), or At Risk (<50)"
  },
  "coreBrainFunctions": [
    { "category": "Memory", "score": "0-100 number", "rating": "Rating and brief explanation" },
    { "category": "Attention & Focus", "score": "0-100 number", "rating": "Rating and brief explanation" },
    { "category": "Processing Speed", "score": "0-100 number", "rating": "Rating and brief explanation" },
    { "category": "Executive Function", "score": "0-100 number", "rating": "Rating and brief explanation" },
    { "category": "Mental Clarity", "score": "0-100 number", "rating": "Rating and brief explanation" },
    { "category": "Language Skills", "score": "0-100 number", "rating": "Rating and brief explanation" },
    { "category": "Problem Solving", "score": "0-100 number", "rating": "Rating and brief explanation" },
    { "category": "Reaction Time", "score": "0-100 number", "rating": "Rating and brief explanation" }
  ],
  "lifestyleImpacts": [
    { "factor": "Sleep quality", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Stress level", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Anxiety load", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Physical activity", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Hydration", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Nutrition quality", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Screen time", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Alcohol / smoking habits", "score": "0-100 number", "impact": "Analysis based on user data" },
    { "factor": "Work burnout level", "score": "0-100 number", "impact": "Analysis based on user data" }
  ],
  "riskIndicators": [
    "List of possible non-diagnostic indicators based on user data. Use careful wording."
  ],
  "cognitiveAge": {
    "actualAge": "User's actual age",
    "estimatedAge": "Estimated cognitive age based on data (use responsibly)"
  },
  "strengths": [
    "List of highlighted positive strengths"
  ],
  "improvementPlan": [
    "List of personalized next steps and recommendations"
  ],
  "progressTracking": [
    "List of simulated comparisons (e.g., Focus baseline established)"
  ]
}
`;

    // Function to handle API call with fallback
    async function generateWithFallback(promptText) {
      try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        return await model.generateContent(promptText);
      } catch (error) {
        console.warn("Primary API Key failed, attempting backup key...", error.message);
        if (process.env.GEMINI_API_KEY_BACKUP) {
          const fallbackGenAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY_BACKUP);
          const fallbackModel = fallbackGenAI.getGenerativeModel({ model: "gemini-2.5-flash" });
          return await fallbackModel.generateContent(promptText);
        }
        throw error;
      }
    }
    
    // Call Gemini API
    const result = await generateWithFallback(prompt);
    const response = await result.response;
    let text = response.text();
    
    // Clean up potential markdown formatting from JSON response
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    const reportData = JSON.parse(text);
    
    // Render report view
    res.render('report', { report: reportData, user: formData });

  } catch (error) {
    console.error("Error generating report:", error);
    res.status(500).send("An error occurred while generating the report. Please try again.");
  }
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
