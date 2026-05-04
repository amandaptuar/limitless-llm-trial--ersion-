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

    // Function to handle API call
    async function generateReport(promptText) {
      const apiKey = process.env.GEMINI_API_KEY || "AIzaSyCEb-b71vP8_LNbA6JgmxBQYhKDS_bKxcc";
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY environment variable is not set.");
      }
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ 
        model: "gemini-2.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });
      return await model.generateContent(promptText);
    }
    
    // Call Gemini API
    const result = await generateReport(prompt);
    const response = await result.response;
    let text = response.text();
    
    // Clean up potential markdown formatting from JSON response
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    let reportData;
    try {
      const startIndex = text.indexOf('{');
      const endIndex = text.lastIndexOf('}');
      if (startIndex !== -1 && endIndex !== -1) {
        text = text.substring(startIndex, endIndex + 1);
      }
      reportData = JSON.parse(text);
    } catch (parseError) {
      console.error("Failed to parse JSON response. Raw text:", text);
      throw new Error("Invalid JSON response from AI model.");
    }
    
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
