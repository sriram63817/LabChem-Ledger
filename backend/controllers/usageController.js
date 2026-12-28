const mongoose = require("mongoose");
const Usage = require("../models/Usage");
const Chemical = require("../models/Chemical");
const ChemicalBatch = require("../models/ChemicalBatch");
const createAuditLog = require("../utils/auditLogger");

const createUsage = async (req, res) => {
  try {
    const { chemical, batch, quantity, purpose, usageDate, notes } = req.body;
    if (!chemical || !batch || !quantity || !purpose) return res.status(400).json({success:false,message:"Chemical, batch, quantity and purpose are required"});
    if (!mongoose.isValidObjectId(chemical) || !mongoose.isValidObjectId(batch)) return res.status(400).json({success:false,message:"Invalid chemical or batch"});
    const amount=Number(quantity); if(!Number.isFinite(amount)||amount<=0) return res.status(400).json({success:false,message:"Usage quantity must be greater than zero"});
    const date=usageDate?new Date(usageDate):new Date(); if(Number.isNaN(date.getTime())||date>new Date()||date<new Date("2000-01-01")) return res.status(400).json({success:false,message:"Invalid usage date"});
    const chem=await Chemical.findOne({_id:chemical,isActive:true}); if(!chem) return res.status(404).json({success:false,message:"Active chemical not found"});
    const b=await ChemicalBatch.findOne({_id:batch,chemical,isActive:true}); if(!b) return res.status(404).json({success:false,message:"Active batch not found for this chemical"});
    if(b.expiryDate<date) return res.status(400).json({success:false,message:"Expired batch cannot be used"});
    if(b.purchaseDate>date) return res.status(400).json({success:false,message:"Batch was not purchased on this usage date"});
    if(b.unit!==chem.unit) return res.status(400).json({success:false,message:"Chemical and batch units do not match"});
    const updated=await ChemicalBatch.findOneAndUpdate({_id:batch,isActive:true,$expr:{$gte:[{$subtract:["$purchasedQuantity",{$add:["$usedQuantity","$disposedQuantity"]}]},amount]}},{$inc:{usedQuantity:amount}},{new:true});
    if(!updated) return res.status(409).json({success:false,message:"Insufficient available stock. Refresh the batch list."});
    let usage;
    try { usage=await Usage.create({chemical,batch,quantity:amount,unit:b.unit,purpose:purpose.trim(),usedBy:req.user._id,usageDate:date,notes:notes||""}); }
    catch(err){ await ChemicalBatch.updateOne({_id:batch},{$inc:{usedQuantity:-amount}}); throw err; }
    await createAuditLog({performedBy:req.user._id,action:"CREATE",module:"USAGE",description:`Recorded ${amount} ${b.unit} usage for batch ${b.batchNumber}`,targetId:usage._id,ipAddress:req.ip});
    return res.status(201).json({success:true,message:"Chemical usage recorded successfully",usage});
  } catch(error){ console.error("Create Usage Error:",error); return res.status(500).json({success:false,message:"Unable to record chemical usage"}); }
};
const getUsageHistory = async(req,res)=>{try{
  const {chemical,batch,search,from,to}=req.query; const filter={};
  if(chemical)filter.chemical=chemical;if(batch)filter.batch=batch;
  if(from||to){filter.usageDate={};if(from)filter.usageDate.$gte=new Date(from);if(to){const end=new Date(to);end.setHours(23,59,59,999);filter.usageDate.$lte=end;}}
  if(req.user.role==="lab_staff")filter.usedBy=req.user._id;
  let q=Usage.find(filter).populate("chemical","chemicalName chemicalCode").populate("batch","batchNumber").populate("usedBy","name email").sort({usageDate:-1});
  const usages=await q; const term=String(search||"").toLowerCase(); const filtered=term?usages.filter(x=>`${x.purpose} ${x.notes} ${x.batch?.batchNumber} ${x.chemical?.chemicalName} ${x.usedBy?.name}`.toLowerCase().includes(term)):usages;
  return res.json({success:true,count:filtered.length,usages:filtered});
}catch(e){console.error("Get Usage Error:",e);return res.status(500).json({success:false,message:"Unable to fetch usage history"});}};
const getFefoBatches=async(req,res)=>{try{const {chemical}=req.params;if(!mongoose.isValidObjectId(chemical))return res.status(400).json({success:false,message:"Invalid chemical ID"});const chem=await Chemical.findOne({_id:chemical,isActive:true});if(!chem)return res.status(404).json({success:false,message:"Active chemical not found"});const today=new Date();const batches=await ChemicalBatch.find({chemical,isActive:true,expiryDate:{$gte:today},purchaseDate:{$lte:today}}).populate("chemical","chemicalName chemicalCode").sort({expiryDate:1,purchaseDate:1});const available=batches.filter(x=>x.purchasedQuantity-x.usedQuantity-x.disposedQuantity>0);return res.json({success:true,recommendedBatch:available[0]||null,batches:available});}catch(e){return res.status(500).json({success:false,message:"Unable to get FEFO recommendations"});}};
module.exports={createUsage,getUsageHistory,getFefoBatches};
