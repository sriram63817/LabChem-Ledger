// Usage (inside backend folder): node scripts/importDataset.js
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const mongoose = require("mongoose");
const User = require("../models/User");
const Chemical = require("../models/Chemical");
const ChemicalBatch = require("../models/ChemicalBatch");
const SafetyRecord = require("../models/SafetyRecord");
const Usage = require("../models/Usage");
const data = require("../../sample-dataset.json");

const generatedChemicals = [
 ["Sulfuric Acid","H2SO4","7664-93-9","Acid","Liquid","Corrosive,Oxidizer","ml","500"],["Nitric Acid","HNO3","7697-37-2","Acid","Liquid","Corrosive,Oxidizer","ml","500"],["Potassium Hydroxide","KOH","1310-58-3","Base","Solid","Corrosive","g","500"],["Ammonium Hydroxide","NH4OH","1336-21-6","Base","Liquid","Corrosive,Irritant","ml","500"],["Ethanol","C2H6O","64-17-5","Solvent","Liquid","Flammable","L","2"],["Methanol","CH4O","67-56-1","Solvent","Liquid","Flammable,Toxic","L","1"],["Isopropanol","C3H8O","67-63-0","Solvent","Liquid","Flammable,Irritant","L","2"],["Hexane","C6H14","110-54-3","Solvent","Liquid","Flammable,Health Hazard","L","1"],["Toluene","C7H8","108-88-3","Solvent","Liquid","Flammable,Health Hazard","L","1"],["Chloroform","CHCl3","67-66-3","Solvent","Liquid","Toxic,Health Hazard","ml","500"],["Ethyl Acetate","C4H8O2","141-78-6","Solvent","Liquid","Flammable,Irritant","L","1"],["Dichloromethane","CH2Cl2","75-09-2","Solvent","Liquid","Toxic,Health Hazard","ml","500"],["Sodium Chloride","NaCl","7647-14-5","Salt","Solid","Irritant","g","500"],["Potassium Chloride","KCl","7447-40-7","Salt","Solid","Irritant","g","500"],["Calcium Chloride","CaCl2","10043-52-4","Salt","Solid","Irritant","g","500"],["Magnesium Sulfate","MgSO4","7487-88-9","Salt","Solid","Irritant","g","500"],["Copper Sulfate","CuSO4","7758-98-7","Salt","Solid","Toxic,Environmental Hazard","g","250"],["Silver Nitrate","AgNO3","7761-88-8","Salt","Solid","Oxidizer,Corrosive","g","100"],["Barium Chloride","BaCl2","10361-37-2","Salt","Solid","Toxic","g","100"],["Potassium Permanganate","KMnO4","7722-64-7","Oxidizer","Solid","Oxidizer,Health Hazard","g","250"],["Hydrogen Peroxide","H2O2","7722-84-1","Oxidizer","Liquid","Oxidizer,Corrosive","ml","500"],["Sodium Hypochlorite","NaOCl","7681-52-9","Oxidizer","Liquid","Oxidizer,Corrosive","L","1"],["Ammonium Nitrate","NH4NO3","6484-52-2","Oxidizer","Solid","Oxidizer","g","500"],["Sodium Nitrate","NaNO3","7631-99-4","Oxidizer","Solid","Oxidizer","g","500"],["Calcium Hypochlorite","Ca(OCl)2","7778-54-3","Oxidizer","Solid","Oxidizer,Corrosive","g","500"],["Boric Acid","H3BO3","10043-35-3","Acid","Solid","Health Hazard","g","500"],["Acetic Acid","C2H4O2","64-19-7","Acid","Liquid","Corrosive,Flammable","ml","500"],["Phosphoric Acid","H3PO4","7664-38-2","Acid","Liquid","Corrosive","ml","500"],["Citric Acid","C6H8O7","77-92-9","Acid","Solid","Irritant","g","500"],["Oxalic Acid","H2C2O4","144-62-7","Acid","Solid","Toxic,Corrosive","g","250"],["Sodium Carbonate","Na2CO3","497-19-8","Base","Solid","Irritant","g","500"],["Sodium Bicarbonate","NaHCO3","144-55-8","Base","Solid","Irritant","g","500"],["Calcium Hydroxide","Ca(OH)2","1305-62-0","Base","Solid","Corrosive,Irritant","g","500"],["Ammonia Solution","NH3","7664-41-7","Base","Gas","Corrosive,Toxic","ml","500"],["Diethyl Ether","C4H10O","60-29-7","Solvent","Liquid","Flammable,Peroxide Former","ml","500"],["Benzene","C6H6","71-43-2","Solvent","Liquid","Flammable,Carcinogen","ml","500"],["Dimethyl Sulfoxide","C2H6OS","67-68-5","Solvent","Liquid","Irritant","ml","500"],["Glycerol","C3H8O3","56-81-5","Other","Liquid","Irritant","L","1"],["Phenol","C6H6O","108-95-2","Other","Solid","Toxic,Corrosive","g","250"],["Sodium Acetate","C2H3NaO2","127-09-3","Salt","Solid","Irritant","g","500"],["Sodium Thiosulfate","Na2S2O3","7772-98-7","Salt","Solid","Irritant","g","500"],["Hydrogen Chloride Gas","HCl","7647-01-0","Acid","Gas","Corrosive,Toxic","g","100"],["Sodium Borohydride","NaBH4","16940-66-2","Oxidizer","Solid","Flammable,Reactive","g","250"],["Lithium Carbonate","Li2CO3","554-13-2","Salt","Solid","Health Hazard","g","250"],["Zinc Sulfate","ZnSO4","7733-02-0","Salt","Solid","Environmental Hazard","g","500"],["Ferric Chloride","FeCl3","7705-08-0","Salt","Solid","Corrosive,Irritant","g","500"],["Iodine","I2","7553-56-2","Oxidizer","Solid","Toxic,Corrosive","g","100"]
].map((row, index) => ({
    chemicalName: row[0], chemicalCode: `CHM${String(index + 4).padStart(3, "0")}`, formula: row[1], casNumber: row[2], category: row[3], physicalState: row[4], hazardClassification: row[5].split(","), storageRequirements: "Use approved laboratory storage", minimumStockLevel: Number(row[7]), unit: row[6]
}));

const add = (Model, filter, doc) => Model.updateOne(filter, { $setOnInsert: doc }, { upsert: true, runValidators: true });

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    const admin = await User.findOne({ role: "admin" });
    if (!admin) throw new Error("Create an admin first: npm run seed:admin");
    const officer = (await User.findOne({ role: "safety_officer" })) || admin;
    const staff = (await User.findOne({ role: "lab_staff" })) || admin;
    const ids = {};
    for (const c of [...data.chemicals, ...generatedChemicals]) {
        await add(Chemical, { chemicalCode: c.chemicalCode }, { ...c, createdBy: admin._id });
        ids[c.chemicalCode] = (await Chemical.findOne({ chemicalCode: c.chemicalCode }))._id;
    }
    for (const { chemicalCode, ...b } of data.batches)
        await add(ChemicalBatch, { batchNumber: b.batchNumber }, { ...b, chemical: ids[chemicalCode], receivedBy: admin._id });
    for (const chemical of generatedChemicals) {
        const batchNumber = `BATCH-${chemical.chemicalCode}`;
        await add(ChemicalBatch, { batchNumber }, {
            chemical: ids[chemical.chemicalCode], batchNumber, supplier: "LabChem Sample Supplier",
            purchaseDate: "2026-01-15", expiryDate: "2028-12-31", purchasedQuantity: chemical.unit === "L" ? 5 : chemical.unit === "kg" ? 5 : 1000,
            unit: chemical.unit, storageLocation: "Central Chemical Store", receivedBy: admin._id
        });
    }
    for (const { chemicalCode, ...r } of data.safetyRecords)
        await add(SafetyRecord, { title: r.title }, { ...r, chemical: ids[chemicalCode], reportedBy: officer._id });
    for (const { chemicalCode, batchNumber, ...r } of data.usageRecords || []) {
        const chemical = ids[chemicalCode];
        const batch = await ChemicalBatch.findOne({ batchNumber });
        if (!chemical || !batch) continue;
        const usageDate = new Date(r.usageDate);
        const filter = { chemical, batch: batch._id, quantity: r.quantity, purpose: r.purpose, usageDate, usedBy: staff._id };
        const result = await Usage.updateOne(filter, { $setOnInsert: { ...filter, unit: batch.unit, notes: r.notes || "" } }, { upsert: true, runValidators: true });
        if (result.upsertedCount) {
            await ChemicalBatch.updateOne({ _id: batch._id }, { $inc: { usedQuantity: r.quantity } });
        }
    }
    console.log("Sample dataset imported");
})()
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
