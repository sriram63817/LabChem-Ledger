
const fs = require("fs");
const path = require("path");

const validateUploadedFile = (req, res, next) => {
    if (!req.file) {
        return next();
    }

    let fileDescriptor;

    try {
        const filePath = req.file.path;
        const extension = path.extname(req.file.originalname).toLowerCase();

        const allowedSignatures = {
            ".pdf": {
                mimeType: "application/pdf",
                signature: Buffer.from("%PDF-")
            },
            ".jpg": {
                mimeType: "image/jpeg",
                signature: Buffer.from([0xFF, 0xD8, 0xFF])
            },
            ".jpeg": {
                mimeType: "image/jpeg",
                signature: Buffer.from([0xFF, 0xD8, 0xFF])
            },
            ".png": {
                mimeType: "image/png",
                signature: Buffer.from([
                    0x89, 0x50, 0x4E, 0x47,
                    0x0D, 0x0A, 0x1A, 0x0A
                ])
            }
        };

        const expected = allowedSignatures[extension];

        if (!expected || req.file.mimetype !== expected.mimeType) {
            fs.unlinkSync(filePath);

            return res.status(400).json({
                success: false,
                message: "Invalid file extension or MIME type"
            });
        }

        const buffer = Buffer.alloc(expected.signature.length);

        fileDescriptor = fs.openSync(filePath, "r");
        const bytesRead = fs.readSync(
            fileDescriptor,
            buffer,
            0,
            buffer.length,
            0
        );

        fs.closeSync(fileDescriptor);
        fileDescriptor = null;

        const isValid =
            bytesRead === expected.signature.length &&
            buffer.equals(expected.signature);

        if (!isValid) {
            fs.unlinkSync(filePath);

            return res.status(400).json({
                success: false,
                message: "File content does not match its actual file type"
            });
        }

        next();

    } catch (error) {
        if (fileDescriptor !== undefined && fileDescriptor !== null) {
            try {
                fs.closeSync(fileDescriptor);
            } catch (closeError) {
                console.error("File Close Error:", closeError.message);
            }
        }

        if (req.file?.path && fs.existsSync(req.file.path)) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (cleanupError) {
                console.error("File Cleanup Error:", cleanupError.message);
            }
        }

        console.error("File Validation Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to validate uploaded file"
        });
    }
};

module.exports = validateUploadedFile;
