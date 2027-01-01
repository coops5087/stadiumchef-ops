/**
 * Speech engines cannot reliably distinguish "suites" and "sweets".
 * Correct the stadium department/location in recognizable operational contexts,
 * not ingredient names, desserts, employee names, or arbitrary text.
 */
export function normalizeStadiumSpeech(input:string):string{
 let text=input;
 if(/^\s*sweets\s*[.!?]?\s*$/i.test(text))return text.replace(/\bsweets\b/i,"Suites");

 // Department labels and tool names are unambiguous operational vocabulary.
 text=text.replace(/\b(?:sweets?|sweet['’]s)\b(?=\s+(?:game[ -]day builds?|hot[ -]?box(?:es)?|prep calculator|event planner|order guide|recipe library|menu allergens?|menu builds?|food ready|chef controls|chef(?:s)?|team|department|kitchen|pantr(?:y|ies)|staff(?:ing)?|attendants?|manager|management|tracker)\b)/gi,"Suites");
 // A numbered guest suite is singular, rather than the department.
 text=text.replace(/\bsweet(?:s)?\s+(?=(?:number|#)\s*\d{1,4}\b)/gi,"Suite ");
 text=text.replace(/(\b(?:in|at|to|from|for|outside|inside)\s+(?:the\s+)?)sweet(?:s)?(?=\s+#?\d{1,4}\b)/gi,"$1Suite");

 // Keep ordinary uses of "sweets" intact. When the phrase identifies the
 // target of an operational command, accept the familiar phonetic variants.
 if(/\b(?:ready|mark|notify|alert|page|request|deliver|send|push|working|staffing|staffed|cook|cooks|chef|chefs|equipment|maintenance|hot[ -]?box|game[ -]day|builds?|allergen|allergy|assigned|assignment)\b/i.test(text)){
  text=text.replace(/(\b(?:for|in|to|at|from|inside|within|into|under|around|throughout|notify|alert|page)\s+(?:the\s+)?)(?:sweets?|sweet['’]s)(?=\s*(?:[.,!?;:]|$)|\s+(?:today|tomorrow|yesterday|right now|please|team|that|on\s+20\d{2}-\d{2}-\d{2}|20\d{2}-\d{2}-\d{2})\b)/gi,"$1Suites");
 }
 return text;
}
