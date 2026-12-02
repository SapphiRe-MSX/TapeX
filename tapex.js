function hex(value, digits) {
    digits = digits || 0;
    return "0x" + value.toString(16).padStart(digits, "0").toUpperCase();
}

function TapeX(buffer) {
    
    var data;

    // CHECK INPUT FORMAT
    if (buffer instanceof Uint8Array) {
        data = buffer;
    } else if (buffer instanceof ArrayBuffer) {
        data = new Uint8Array(buffer);
    } else {
        throw new Error("TapeX expects an ArrayBuffer or Uint8Array");
    }

    /*********************************/
    /* IO object factory for readers */
    /*********************************/

    const TapeXIO = function(data) {
        var pos = 0;
        function checkOutOfData(offset) {
            if (offset > data.length) {
                throw new Error("Unexpected end of file");
            }
        }

        function getSize() {
            return data.length;
        }

        function getPos() {
            return pos;
        }

        function setPos(offset) {
            checkOutOfData(offset);
            pos = offset;
        }

        function readByte() {
            checkOutOfData(pos+1);
            return data[pos++];
        }

        function readWord() {
            checkOutOfData(pos+2);
            var value = data[pos] | (data[pos + 1] << 8);
            pos += 2;
            return value;
        }

        function read3Bytes() {
            checkOutOfData(pos+3);
            var value = data[pos] | (data[pos + 1] << 8) | (data[pos + 2] << 16);
            pos += 3;
            return value;
        }

        function readDWord() {
            checkOutOfData(pos+4);
            var value = data[pos] +
                        data[pos + 1] * 0x100 +
                        data[pos + 2] * 0x10000 +
                        data[pos + 3] * 0x1000000;
            pos += 4;
            return value;
        }

        function readBytes(length) {
            checkOutOfData(pos+length);
            var bytes = data.subarray(pos, pos + length);
            pos += length;
            return bytes;
        }

        function readString(length) {
            checkOutOfData(pos+length);
            var result = "";

            for (var i = 0; i < length; i++) {
                result += String.fromCharCode(readByte());
            }

            return result;
        }

        function peek(pattern) {
            if (typeof pattern === "string") {
                pattern = Array.from(pattern, function(c) {
                    return c.charCodeAt(0);
                });
            }

            if (pos + pattern.length > data.length) {
                return false;
            }

            for (var i = 0; i < pattern.length; i++) {
                if (data[pos + i] !== pattern[i]) { return false; }
            }

            return true;
        }

        return {
            getSize: getSize,
            getPos: getPos,
            setPos: setPos,
            readByte: readByte,
            readWord: readWord,
            read3Bytes: read3Bytes,
            readDWord: readDWord,
            readBytes: readBytes,
            readString: readString,
            peek: peek
        };
    };

    // STATUS
    var blockReaders = TapeXblockReaders();
    var io = TapeXIO(data);
    var blocks = [];

    var format = null;
    var version = null;
    var firstBlock = 0;

    /************************/
    /* FILE FORMAT CHECKING */
    /************************/

    var casMarker = [0x1F, 0xA6, 0xDE, 0xBA,0xCC, 0x13, 0x7D, 0x74]

    function checkFileType() {

        function checkCAS() {
            io.setPos(0);
            return io.peek(casMarker);
        }

        function checkTAP() {
            io.setPos(0);

            while (io.getPos() < data.length) {
                if (io.getPos() + 2 > data.length) {
                    return false;
                }

                var length = io.readWord();

                if (io.getPos() + length > data.length) {
                    return false;
                }

                io.setPos(io.getPos() + length);
            }

            return io.getPos() === data.length;
        }

        function checkTZX() {
            io.setPos(0);
            return io.peek("ZXTape!\x1A");
        }

        if (checkCAS()) { return "cas"; }
        if (checkTAP()) { return "tap"; }
        if (checkTZX()) { return "tzx"; }

        return null;
    }

    /*****************/
    /* BLOCK READING */
    /*****************/

    /* Read and decode a tape file */
    function readTape(format) {
        var lastHeader = null;
        var decodedBlockIndex = 0;

        /* Reset semantic decoding state */
        function resetHeaderState() {
            lastHeader = null;
            decodedBlockIndex = 0;
        }

        /* Semantic decoders by block type */
        var semanticDecoders = {
            "Amstrad header": decodeAmstradHeader,
            "MSX header": decodeMSXHeader,
            "MSX binary block": decodeMSXBinaryBlock,
            "Spectrum header": decodeSpectrumHeader,
            "Spectrum block": decodeSpectrumBlock
        };

        /* Get the semantic decoder for a block type */
        function getSemanticDecoder(decodedType) {
            var decoder = semanticDecoders[decodedType];

            if (!decoder) {
                var parts = decodedType.split(" ");
                var genericType = parts[0] + " " + parts[parts.length - 1];
                decoder = semanticDecoders[genericType];
            }

            return decoder || null;
        }

        /* Decode a semantic header */
        function decodeSemanticHeader(block, headerType) {
            block.decodedType = headerType + " header";

            var decoder = getSemanticDecoder(block.decodedType);
            if (decoder) { decoder(block); }

            lastHeader = headerType;
            decodedBlockIndex = 0;
        }

        /* Decode a semantic data block */
        function decodeSemanticBlock(block) {
            block.decodedType = (lastHeader || "Custom") + " block";
            decodedBlockIndex++;

            var decoder = getSemanticDecoder(block.decodedType);
            if (decoder) { decoder(block); }

            if (lastHeader === "MSX ascii") {
                block.decodedType += " " + decodedBlockIndex;

                if (block.data.includes(0x1A)) {
                    resetHeaderState();
                }
            } else {
                resetHeaderState();
            }
        }

        /* Read a CAS file */
        function readCASblocks() {
            io.setPos(0);

            while ( (io.getPos() + casMarker.length <= data.length)) {
                var offset = io.getPos();
                if (!io.peek(casMarker)) {
                    throw new Error("Malformed CAS file");
                }

                io.setPos(io.getPos() + casMarker.length);

                var block;
                var headerType = msxHeaderType(data.subarray(io.getPos(), io.getPos()+16));
                if ( headerType !== null ) {
                    block = blockReaders["cas-header"](io);
                    decodeSemanticHeader(block, headerType);
                } else {
                    var blockReader = lastHeader || "Custom";
                    if (blockReader.includes("unknown") || blockReader === "Custom") {
                        blockReader = "custom";
                    } else {
                        blockReader = blockReader.split(" ").pop();
                    }
                    var reader = blockReaders["cas-block-" + blockReader];
                    block = reader(io);
                    decodeSemanticBlock(block);

                }

                block.type = "cas-block";
                block.offset = offset;
                block.size = io.getPos() - block.offset;
                blocks.push(block);
            }
        }

        /* Read a TAP or TZX file */
        function readBlocks() {
            /* Read a TAP block */
            function readTAPblock() {
                var block = blockReaders["tap-block"](io);
                block.type = "tap-block";
                return block;
            }

            /* Read a TZX block */
            function readTZXblock() {
                var id = io.readByte();
                var reader = blockReaders[id];

                if (!reader) {
                    throw new Error(
                        "TapeX unsupported block tzx 0x" +
                        id.toString(16).padStart(2, "0").toUpperCase()
                    );
                }

                var block = reader(io);
                block.id = id;

                return block;
            }

            var physicalReaders = {
                "tap": readTAPblock,
                "tzx": readTZXblock
            };

            while (io.getPos() < data.length) {
                var offset = io.getPos();
                var block = physicalReaders[format]();

                if (isDataBlock(block)) {
                    var headerType = format === "tap"
                        ? spectrumHeaderType(block.data)
                        : getHeaderBlockType(block.data);

                    if (headerType !== null) {
                        decodeSemanticHeader(block, headerType);
                    } else if (lastHeader !== null) {
                        decodeSemanticBlock(block);
                    }
                }

                block.offset = offset;
                block.size = io.getPos() - block.offset;
                blocks.push(block);
            }
        }

        io.setPos(0);
        version = null;
        firstBlock = 0;

        if (format === "cas") {
            readCASblocks();
        } else {
            if (format === "tzx") {
                io.setPos(8);
                version = io.readByte() + "." + io.readByte();
                firstBlock = io.getPos();
            }

            readBlocks();
        }
    }

    /*************************/
    /* HEADER IDENTIFICATION */
    /*************************/

    var amstradHeaderTypes = [
        "Amstrad basic",
        "Amstrad protected basic",
        "Amstrad binary",
        "Amstrad protected binary",
        "Amstrad screen",
        "Amstrad protected screen",
        "Amstrad ascii",
        "Amstrad protected ascii"
    ];

    function amstradHeaderType(data) {
        if (data.length !== 263) { return null; }
        if (data[0] !== 0x2C) { return null; }

        var type = data[19];

        /*
        if ( data[259] !== 0xFF ||
             data[260] !== 0xFF ||
             data[261] !== 0xFF ||
             data[262] !== 0xFF ) {
            return null;
        }
        */

        return amstradHeaderTypes[type] || null;
    }

    function msxHeaderType(data) {
        if ( data.length !== 16 ) { return null; }

        var id = data[0];
        for (var i = 1; i < 10; i++) {
            if (data[i] !== id) { return null; }
        }

        switch (id) {
            case 0x01: return "MSX rsc";
            case 0xD0: return "MSX binary";
            case 0xD3: return "MSX basic";
            case 0xEA: return "MSX ascii";
        }
        return "MSX unknown (" + hex(id, 2) + ")";
    }

    var spectrumHeaderTypes = [
        "Spectrum basic",
        "Spectrum numeric array",
        "Spectrum character array",
        "Spectrum code"
    ];

    function spectrumHeaderType(data) {
        if (data.length !== 19 || data[0] !== 0x00) { return null; }
        return spectrumHeaderTypes[data[1]] || "Spectrum unknown (" + hex(data[1], 2) + ")";
    }

    /* Identify the header type */
    function getHeaderBlockType(data) {
        var detectors = [amstradHeaderType, msxHeaderType, spectrumHeaderType];

        for (var detector of detectors) {
            var type = detector(data);
            if (type !== null) { return type; }
        }

        return null;
    }

    /***************************/
    /* BLOCK SEMANTIC DECODING */
    /***************************/

    function decodeAmstradHeader(block) {
        var io = TapeXIO(block.data);

        io.setPos(1);

        block["semantic-Filename"] = io.readString(16);
        block["semantic-Block number"] = String(io.readByte());
        block["semantic-Last block"] = io.readByte() ? "Yes" : "No";

        var headerType = io.readByte();
        block["semantic-Header Type"] = amstradHeaderTypes[headerType];

        block["semantic-Data length"] = io.readWord() + " bytes";
        block["semantic-Load address"] = hex(io.readWord(), 4);

        block["semantic-First block"] = io.readByte() ? "Yes" : "No";
        block["semantic-Logical length"] = io.readWord() + " bytes";
        block["semantic-Exec address"] = hex(io.readWord(), 4);
    }

    function decodeMSXHeader(block) {
        var io = TapeXIO(block.data);

        block["semantic-Pilot byte"] = hex(io.readByte(),2);
        io.setPos(10);
        block["semantic-Filename"] = io.readString(6);
    }

    function decodeMSXBinaryBlock(block) {
        var io = TapeXIO(block.data);

        var start = io.readWord();
        var end = io.readWord();
        var exec = io.readWord();

        block["semantic-Start"] = hex(start, 4);
        block["semantic-End"] = hex(end, 4);
        block["semantic-Exec"] = hex(exec, 4);
    }

    function decodeSpectrumHeader(block) {
        var io = TapeXIO(block.data);
        io.readByte(); // Skip flag byte
        io.readByte(); // Skip header type

        decodeSpectrumBlock(block);
        block["semantic-Header Type"] = block.decodedType.slice(0, -7);
        block["semantic-Filename"] = io.readString(10);
        block["semantic-Data Length"] = io.readWord() + " bytes";
        block["semantic-Parameter 1"] = io.readWord();
        block["semantic-Parameter 2"] = io.readWord();
    }


    function decodeSpectrumBlock(block) {
        block["semantic-Flag"] = hex(block.data[0], 2);

        var checksum = 0;
        for (var byte of block.data) {
            checksum ^= byte;
        }

        var stored = block.data[block.data.length - 1];
        var expected = checksum ^ stored;

        block["semantic-Checksum"] = hex(stored, 2) +
            (checksum === 0
                ? " (OK)"
                : " (ERROR, expected " + hex(expected, 2) + ")");
    }


    /**************/
    /* Public API */
    /**************/

    function getBlocks() {
        return blocks;
    }

    function getData(offset, size) {
        return data.subarray(offset, offset + size);
    }

    function getFormat() {
        return format;
    }

    function getHeader() {
        return data.subarray(0, firstBlock);
    }

    function getVersion() {
        return version;
    }

    function isDataBlock(block) {
        return format === "tap" ||
               format === "cas" ||
               [0x10,0x11,0x14,0x15,0x18,0x19,0x4B].includes(block.id);
    }

    /* INIT CODE */

    format = checkFileType();
    if (format === null) { throw new Error("Unrecognized tape format"); }
    readTape(format);

    return {
        getBlocks: getBlocks,
        getData: getData,
        getFormat: getFormat,
        getHeader: getHeader,
        getVersion: getVersion,
        isDataBlock: isDataBlock
    };
}
