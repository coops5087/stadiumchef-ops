import "server-only";
import type { IpoeTemplate } from "./ipoe-model";
// Workbook source: IPOE Audit rows 19–73; Scoring Guide rows 5–9, 20–22.
// Sample audit responses and reviewer details are deliberately not imported.
export const IPOE_TEMPLATE: IpoeTemplate = {
  "version": "2026-12-31-v1",
  "name": "Culinary In Pursuit of Excellence (IPOE)",
  "pillars": [
    {
      "id": "sanitation",
      "name": "Sanitation & Food Safety",
      "weight": 0.4
    },
    {
      "id": "people",
      "name": "People & Leadership",
      "weight": 0.15
    },
    {
      "id": "execution",
      "name": "Execution & Readiness",
      "weight": 0.2
    },
    {
      "id": "performance",
      "name": "Performance & Cost Discipline",
      "weight": 0.15
    },
    {
      "id": "innovation",
      "name": "Innovation & Guest Experience",
      "weight": 0.1
    }
  ],
  "checks": [
    {
      "id": "1",
      "pillar": "sanitation",
      "title": "Inspection readiness",
      "standard": "Food Safety & Inspection Readiness\n\nAll Health Department, QRE, Diversey, and Origami requirements should be current, readily accessible, and inspection-ready at all times.                              \nThe expectation is simple: Every culinary area should be inspection-ready at any time, without advance notice."
    },
    {
      "id": "2",
      "pillar": "sanitation",
      "title": "Sanitation ownership",
      "standard": "Location has an assigned salried/hourly sanatarian or designated manager responisble for duties"
    },
    {
      "id": "3",
      "pillar": "sanitation",
      "title": "Manager certification",
      "standard": "Managers have current CPR and valid National ServSafe certification as required."
    },
    {
      "id": "4",
      "pillar": "sanitation",
      "title": "Core information",
      "standard": "Sanitation Command Center Requirements\nAll required safety, sanitation, food safety, and operational resources should be current, organized, and readily accessible through Levy Dish and/or the location’s Sanitation Command Center.\n\nThe Sanitation Command Center should be **clean, organized, current, and easy for team members to navigate**, serving as the central resource for food safety expectations, documentation, and daily sanitation execution."
    },
    {
      "id": "5",
      "pillar": "sanitation",
      "title": "Team Member Everyday Safety equipment in use",
      "standard": "Safety gear, cut gloves, and slip-resistant shoes are available and used."
    },
    {
      "id": "6",
      "pillar": "sanitation",
      "title": "Chemical and Cleaning Safety equipment",
      "standard": "**Personal Protective Equipment (PPE) kits are in place, easily accessible, and actively used in all areas where chemicals are stored or handled beyond products connected to dispensing systems with signage.\n\nAll required PPE should be maintained in good condition, stored near the point of use, and readily accessible to team members."
    },
    {
      "id": "7",
      "pillar": "sanitation",
      "title": "Levy/Compass Core signage",
      "standard": "Levy / Compass core signage and all-in-one signage / Or indivdual Locations specfic signs are posted in permitted kitchen areas."
    },
    {
      "id": "8",
      "pillar": "sanitation",
      "title": "Pre-shift sanitation",
      "standard": "Sanitation Basic Pre-Shift Training  Binder is printed, available, and being used for daily expectations."
    },
    {
      "id": "9",
      "pillar": "sanitation",
      "title": "Training records",
      "standard": "Major pre-shift and sanitation training attendance is tracked and the team can show the latest record."
    },
    {
      "id": "10",
      "pillar": "sanitation",
      "title": "Labeling / storage",
      "standard": "Cooler items are labeled, organized, dated, and stored to prevent food hazards."
    },
    {
      "id": "11",
      "pillar": "sanitation",
      "title": "Hot water",
      "standard": "Hot-water QR, checks are completed with the location-specific process and evidence is posted."
    },
    {
      "id": "12",
      "pillar": "sanitation",
      "title": "Dish machine",
      "standard": "Dish Machine Temperature Verification\nDish machine final rinse temperatures are verified and maintained at 185–190°F, or according to applicable local Health Department requirements.\n- Dish machine temperature pucks and/or heat test strips are readily available and used to verify proper sanitizing temperatures.\n- Verification checks are completed regularly and documented as required.\n- Any temperature or sanitization concerns are addressed immediately before the machine is returned to service.\n\nThe expectation is that dish machines are operating properly, verification tools are available, and the team is prepared to demonstrate compliance at any time."
    },
    {
      "id": "13",
      "pillar": "sanitation",
      "title": "Hand sinks",
      "standard": "Hand sink water reaches at least 100°F or per applicable local requirement."
    },
    {
      "id": "14",
      "pillar": "sanitation",
      "title": "TPHC labels",
      "standard": "Time as a Public Health Control labels are used correctly for any identified and track foods that are held without temperature control for a limited period. All food must be labeled with 4-hour rule of when food must be served or discarded. And are Print in YELLOW"
    },
    {
      "id": "15",
      "pillar": "sanitation",
      "title": "Line checks",
      "standard": "Smartsheet sanitation and line checks are completed and available for review."
    },
    {
      "id": "16",
      "pillar": "sanitation",
      "title": "SDS Binders Via Diversey / Chemicals",
      "standard": "SDS books are complete with the addition of Self Printed SDS sheets for (DIAL Hand Soap + Sterno Fluid), must be manaually added. Chemical containers are labeled, and products are not mixed."
    },
    {
      "id": "17",
      "pillar": "sanitation",
      "title": "Prep N Print",
      "standard": "Prep N Print machines are active and functioning where required."
    },
    {
      "id": "18",
      "pillar": "sanitation",
      "title": "Thermometer Calibration",
      "standard": "All food thermometers are properly calibrated, functioning correctly, and readily available for use. Calibration is completed according to company standards, and the required Thermometer Calibration Log is current, accurate, and completed at the required frequency."
    },
    {
      "id": "19",
      "pillar": "sanitation",
      "title": "Waste Not 2.0",
      "standard": "**Waste Not 2.0 tablets are operational and being utilized daily. Locations are expected to consistently track and record food waste in Waste Not 2.0 on every day the location is open and operating."
    },
    {
      "id": "20",
      "pillar": "sanitation",
      "title": "Cart tags",
      "standard": "Cart tags are printed, color-coded, and used by space."
    },
    {
      "id": "21",
      "pillar": "sanitation",
      "title": "Hot Box logs",
      "standard": "Hot Box logs are available, complete, accurate, and filled out at the required time."
    },
    {
      "id": "22",
      "pillar": "sanitation",
      "title": "Who is Watching Over Sanitation Documentation? Dedicated Sanitation Documentation Team Members",
      "standard": "**Dedicated Sanitation Documentation Team Members:** Designated team members are assigned to each operational kitchen to support the timely, accurate, and consistent completion of all required food safety and sanitation documentation, including temperature logs, cooking and cooling logs, hot-holding logs, thermometer calibration logs, and other required operational records."
    },
    {
      "id": "23",
      "pillar": "sanitation",
      "title": "End-to-end tracking",
      "standard": "Food Tempatures are tracked from start to finish with complete documentation."
    },
    {
      "id": "24",
      "pillar": "sanitation",
      "title": "Time Temperature logs",
      "standard": "Time Temperature logs are available, complete, accurate, and filled out at the required time."
    },
    {
      "id": "25",
      "pillar": "sanitation",
      "title": "Daily sanitation walk",
      "standard": "Leadership completes a daily sanitation / post-event cleaning walk and closes findings. Daily, weekly, and monthly cleaning schedules established and consistently followed. Also, recommend that Executive Chefs and Directors are walking with HD and Diversey inspectors."
    },
    {
      "id": "26",
      "pillar": "people",
      "title": "Daily Culinary Family Meal Standards",
      "standard": "Healthy, balanced team member meals provided each shift."
    },
    {
      "id": "27",
      "pillar": "people",
      "title": "Training and skill checks",
      "standard": "Team members can explain the standard and demonstrate required sanitation / food-safety skills."
    },
    {
      "id": "28",
      "pillar": "people",
      "title": "Pre-shift coaching",
      "standard": "Pre-shift expectations, coaching, and accountability are visible and consistent."
    },
    {
      "id": "29",
      "pillar": "people",
      "title": "Partner alignment",
      "standard": "Chef and DO are on the same page with partner priorities and commitments."
    },
    {
      "id": "30",
      "pillar": "people",
      "title": "Salaried chef development",
      "standard": "Career path and development actions have been started for salaried chefs."
    },
    {
      "id": "31",
      "pillar": "people",
      "title": "Hourly culinary development",
      "standard": "Hourly culinary team has development actions / Keys to the Future teams members in attendance."
    },
    {
      "id": "32",
      "pillar": "people",
      "title": "Recognition",
      "standard": "Levy Legends or other recognition nominations are active and connected to standards."
    },
    {
      "id": "33",
      "pillar": "people",
      "title": "Staffing readiness",
      "standard": "Staffing plan is ready before event production and supports sanitation documentation."
    },
    {
      "id": "34",
      "pillar": "people",
      "title": "Role clarity",
      "standard": "Culinary and sanitation leaders know who owns each control, log, walk, and follow-up."
    },
    {
      "id": "35",
      "pillar": "execution",
      "title": "Season Planning Call Readiness & Information Accuracy",
      "standard": "Required information is accurate, current, and prepared in advance of scheduled calls. Teams are ready to discuss operational updates, key metrics, action items, challenges, and upcoming priorities, with supporting documentation readily available when needed."
    },
    {
      "id": "36",
      "pillar": "execution",
      "title": "Staff show quality",
      "standard": "Staff are in uniform and look professional in all inspected areas."
    },
    {
      "id": "37",
      "pillar": "execution",
      "title": "Set-up show quality",
      "standard": "Chef Table Setup & Presentation Standards\nSet-ups, displays, and merchandising show appropriate culinary influence for the menu items being served. Along with teams should be following the Levy Chef table standards.\nAll culinary areas should be fully set and show-ready at least 15 minutes prior to opening.\n\nThe goal is for every Chef Table to create an immediate visual impact and reinforce the quality, creativity, and care behind the culinary experience."
    },
    {
      "id": "38",
      "pillar": "execution",
      "title": "Menu Writing Standards",
      "standard": "**Menu Standards**\n- Menus are accurate, well-written, seasonal where appropriate, and aligned with the overall culinary strategy.\n- All menus must follow the **Levy Menu Writing Guidelines** to ensure consistency in formatting, descriptions, terminology, and presentation.\n- Each menu must incorporate a minimum of **three Tasteline recipes**.\n- Every menu item must feature a minimum of **three ingredients or components** to promote quality, creativity, and a complete guest experience.\n- All menus are finalized, accurately costed, and reviewed by regional culinary leadership prior to implementation.\n- Suite menu fact sheets are completed, accurate, and readily accessible to both FOH and BOH teams to support menu knowledge, execution, and guest communication."
    },
    {
      "id": "39",
      "pillar": "execution",
      "title": "Client tastings",
      "standard": "Client & Partner Tasting Expectations\nAll **Client and Partner Tasting menusshould be reviewed and aligned with the **Regional Chef prior to the tasting.\n\nAs part of the planning process, the culinary team should provide the previous three Client/Partner Tasting menus for review. This will help ensure we continue to evolve the experience, introduce new ideas, and avoid unnecessary repetition.\n\nThe overall tasting should showcase a balance of fan favorites, innovation, premium execution, visual impact, and operational feasibility while demonstrating how the culinary program continues to evolve."
    },
    {
      "id": "40",
      "pillar": "execution",
      "title": "Recipe standards",
      "standard": "Recipes should be readily available and easily accessible to all culinary team members. Recipes should be organized into **four clearly defined categories**, either in dedicated binders or digitally on a kitchen computer or tablet:\n\nThe goal is to ensure every team member has access to clear, consistent, and executable recipes that support quality, portion control, training, and accurate food-cost management.                                                                                                                                   - Premium Recipes should either be in Levy Excel format or in BSS. Concessions should be placed in BSS."
    },
    {
      "id": "41",
      "pillar": "execution",
      "title": "Allergen controls",
      "standard": "**Allergen Communication & Awareness:** Allergen communication, substitutions, signage, and food-hazard controls are clearly established and aligned with company Core Signatures and food safety standards."
    },
    {
      "id": "42",
      "pillar": "execution",
      "title": "Event readiness",
      "standard": "**Operational Readiness & Purchasing Accountability:** Production, ordering, space allocation, equipment, and staffing are planned and confirmed prior to event or team arrival."
    },
    {
      "id": "43",
      "pillar": "execution",
      "title": "Temperature accuracy",
      "standard": "**Time & Temperature Control:** Premium and Concessions food is maintained and served at proper temperatures, with required monitoring and documentation completed in accordance with company standards and local Health Department requirements."
    },
    {
      "id": "44",
      "pillar": "performance",
      "title": "Financial Management(PSR)",
      "standard": "Financial Management (PSR)\nYou must activetly attend PSR calls on a weekly basis. \n- Chefs understand and actively review their PSR and supporting financial documents.\n- Chefs demonstrate a clear understanding of their financial performance, identify opportunities for improvement, and develop actionable plans to address variances.\n- Culinary labor schedules are accurately costed, aligned with business needs, and proactively managed to budget.\n- Chefs take ownership of their financial results and demonstrate accountability for both food and labor costs."
    },
    {
      "id": "45",
      "pillar": "performance",
      "title": "Premium food cost",
      "standard": "Premium food cost is tracked at or below budget, with an explanation for variance."
    },
    {
      "id": "46",
      "pillar": "performance",
      "title": "Concession food cost",
      "standard": "Concession food cost is tracked at or below budget, with an explanation for variance."
    },
    {
      "id": "47",
      "pillar": "performance",
      "title": "BOH labor",
      "standard": "Labor Management (MyStaff)\n· Scheduling and clock-in compliance. Premium and concession BOH labor are tracked and managed to plan."
    },
    {
      "id": "48",
      "pillar": "performance",
      "title": "Supply Chain Partnership & Compliance",
      "standard": "**Purchasing & Supply Chain Management**\n- Culinary and Purchasing teams are actively partnered to ensure requisitions, orders, and product confirmations are accurate and completed on time.\n- Monthly alignment meetings are held to maintain clear communication, address product availability and purchasing concerns, and ensure operational readiness.\n- All purchasing adheres to **FoodBuy guidelines**, utilizing approved suppliers and products.\n- Purchasing activity is regularly reviewed to ensure compliance with the **Master Order Guide (MOG)** and identify opportunities for improved purchasing efficiency, product consistency, and cost management."
    },
    {
      "id": "49",
      "pillar": "performance",
      "title": "Inventory Management",
      "standard": "Full compliance with established inventory procedures, including the accurate and timely completion of RT1 and RT2.\n- Inventory scanners are consistently utilized throughout the inventory process to ensure accuracy, efficiency, and accountability.\n- Culinary leadership actively reviews inventory results, identifies discrepancies, and takes corrective action as needed."
    },
    {
      "id": "50",
      "pillar": "performance",
      "title": "Waste Not 2.0",
      "standard": "**Waste Not 2.0 tablets are operational and being utilized daily.** Locations are expected to consistently track and record food waste in Waste Not 2.0 on **every day the location is open and operating**."
    },
    {
      "id": "51",
      "pillar": "innovation",
      "title": "Fresh ingredients",
      "standard": "Fresh, seasonal ingredients and tasting standards are evident across areas."
    },
    {
      "id": "52",
      "pillar": "innovation",
      "title": "Foundation of Flavor - Levy 10 Core Condiments.",
      "standard": "Foundations of flavor, bulk condiments, and finished food items are prepared correctly, consistently, and taste as intended. This includes, but is not limited to: Caesar Dressing, Garlic Croutons, Red Wine Vinaigrette, Horseradish Sauce, Cocktail Sauce, Lemon Aioli, Mrs. Levy’s Chicken Salad, Parmesan Garlic Dip, Dill Pickle Dip, and Beer Cheese Dip."
    },
    {
      "id": "53",
      "pillar": "innovation",
      "title": "WOCAT / Guest Experience",
      "standard": "The location demonstrates a current guest-experience improvement or WOW initiative with clear execution and follow-through. The experience should feel Authentically Levy, showcasing creativity, thoughtful personal touches, strong presentation, and memorable moments that elevate the overall guest experience."
    },
    {
      "id": "54",
      "pillar": "innovation",
      "title": "Best-practice sharing",
      "standard": "The location has adopted and successfully implemented a proven regional best practice and actively contributes to continuous improvement by sharing at least three successful ideas or best practices of its own throughout the calendar year."
    },
    {
      "id": "55",
      "pillar": "innovation",
      "title": "Action-plan discipline",
      "standard": "Prior action plan is current, owners know their items, and 7-day / 30-day follow-up is visible."
    }
  ],
  "gates": [
    {
      "id": "gate-health",
      "title": "Health Department critical miss",
      "question": "Health Department critical miss?",
      "response": "Escalate immediately and document corrective action.",
      "evidence": "Inspection report / corrective action",
      "closeWhen": "Verified correction and no repeat"
    },
    {
      "id": "gate-foreign",
      "title": "Foreign-object incident",
      "question": "Foreign-object incident?",
      "response": "Protect the guest/team, investigate source, and implement prevention control.",
      "evidence": "Incident review / prevention check",
      "closeWhen": "Root cause addressed and verified"
    },
    {
      "id": "gate-logs",
      "title": "Critical or missing Time & Temperature / Hot Box log",
      "question": "Critical/missing log failure?",
      "response": "Correct process, retrain team, and validate the next operating period.",
      "evidence": "Completed logs + skill check",
      "closeWhen": "Successful verification period"
    }
  ],
  "ratings": [
    {
      "score": 5,
      "meaning": "Leading / model",
      "when": "Consistent execution, no repeat finding, records are complete."
    },
    {
      "score": 4,
      "meaning": "Strong / minor opportunity",
      "when": "Standard is met with a small owned opportunity."
    },
    {
      "score": 3,
      "meaning": "Meets / needs follow-up",
      "when": "Generally met, but consistency, documentation, or verification needs attention."
    },
    {
      "score": 2,
      "meaning": "At risk / repeated misses",
      "when": "Controls are weak or misses are recurring; corrective action is required."
    },
    {
      "score": 1,
      "meaning": "Critical / immediate intervention",
      "when": "Control failed, requirement was missed, or risk is immediate."
    }
  ]
};
