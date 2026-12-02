function TapeXblockReaders() {

    var blockReaders = {};    

    /* CAS READERS */

    // CAS Header Block
    blockReaders["cas-header"] = function(io) {
        return {
            data: io.readBytes(16)
        };
    };

    // CAS ASCII Data Block
    blockReaders["cas-block-ascii"] = function(io) {
        return {
            data: io.readBytes(256)
        };
    };


    function gotoNextCASmarker(io) {
        var casMarker = [0x1F, 0xA6, 0xDE, 0xBA, 0xCC, 0x13, 0x7D, 0x74];
        var pos = Math.ceil(io.getPos() / 8) * 8;
        while (pos + casMarker.length <= io.getSize()) {
            io.setPos(pos);
            if (io.peek(casMarker)) { return; }
            pos += 8;
        }
        io.setPos(io.getSize());
    }

    // CAS BASIC Data Block
    blockReaders["cas-block-basic"] = function(io) {
        var offset = io.getPos();
        var address = 0x8001;

        while (address !== 0) {
            var next = io.readWord();
            if (next !== 0) { io.setPos(io.getPos() + (next - address) - 2); }
            address = next;
        }

        var length = io.getPos() - offset;
        io.setPos(offset);
        var data = io.readBytes(length);
        gotoNextCASmarker(io);

        return {
            data: data
        };
    };

    // CAS Binary Data Block
    blockReaders["cas-block-binary"] = function(io) {
        var offset = io.getPos();

        var start = io.readWord();
        var end = io.readWord();

        io.setPos(offset);
        var data = io.readBytes(6 + end - start + 1);

        gotoNextCASmarker(io);

        return {
            data: data
        };
    };

    // CAS Custom Data Block
    blockReaders["cas-block-custom"] = function(io) {
        var offset = io.getPos();
        gotoNextCASmarker(io);

        var length = io.getPos() - offset;
        io.setPos(offset);

        return {
            data: io.readBytes(length)
        };
    };

    blockReaders["cas-block-rsc"] = blockReaders["cas-block-custom"];

    /* TAP READER */

    blockReaders["tap-block"] = function(io) {
        var length = io.readWord();
        return {
            length: length,
            // data also includes the flag byte and checksum to provide a common interface
            data: io.readBytes(length),
        };
    };



    /* TZX READERS */

    // 0x10 Standard Speed Data Block
    blockReaders[0x10] = function(io) {
        var pause = io.readWord();
        var length = io.readWord();
        return {
            type: "standard-speed-data",
            pause: pause,
            length: length,
            data: io.readBytes(length)
        };
    };

    // 0x11 Turbo Speed Data Block
    blockReaders[0x11] = function(io) {
        var pilotPulse = io.readWord();
        var sync1Pulse = io.readWord();
        var sync2Pulse = io.readWord();
        var zeroPulse = io.readWord();
        var onePulse = io.readWord();
        var pilotPulses = io.readWord();
        var usedBits = io.readByte();
        var pause = io.readWord();
        var length = io.read3Bytes();
        return {
            type: "turbo-speed-data",
            pilotPulse: pilotPulse,
            sync1Pulse: sync1Pulse,
            sync2Pulse: sync2Pulse,
            zeroPulse: zeroPulse,
            onePulse: onePulse,
            pilotPulses: pilotPulses,
            usedBits: usedBits,
            pause: pause,
            length: length,
            data: io.readBytes(length)
        };
    };

    // 0x13 Pulse sequence
    blockReaders[0x13] = function(io) {
        var count = io.readByte();
        var pulses = [];

        for (var i = 0; i < count; i++) {
            pulses.push(io.readWord());
        }

        return {
            type: "pulse-sequence",
            count: count,
            pulses: pulses
        };
    };

    // 0x20 Pause (silence) or 'Stop the Tape' command
    blockReaders[0x20] = function(io) {
        return {
            type: "pause-or-stop",
            pause: io.readWord()
        };
    };

    // 0x30 Text description
    blockReaders[0x30] = function(io) {
        var length = io.readByte();
        return {
            type: "text-description",
            length: length,
            text: io.readString(length)
        };
    };

    // 0x32 Archive info
    var archiveInfoTypes = {
        0x00: "full-title",
        0x01: "publisher",
        0x02: "author",
        0x03: "year",
        0x04: "language",
        0x05: "type",
        0x06: "price",
        0x07: "protection",
        0x08: "origin",
        0xFF: "comment"
    };

    blockReaders[0x32] = function(io) {
        var length = io.readWord();
        var count = io.readByte();
        var entries = [];

        for (var i = 0; i < count; i++) {
            var type = io.readByte();
            var textLength = io.readByte();
            var text = io.readString(textLength);

            entries.push({
                type: type,
                typeName: archiveInfoTypes[type] || "unknown",
                text: text
            });
        }

        return {
            type: "archive-info",
            length: length,
            entries: entries
        };
    };

    // 0x35 Custom info block
    blockReaders[0x35] = function(io) {
        var identification = io.readString(16);
        var length = io.readDWord();
        return {
            type: "custom-info",
            identification: identification,
            length: length,
            data: io.readBytes(length)
        };
    };

    // 0x4B Kansas City Standard
    blockReaders[0x4B] = function(io) {
        var length = io.readDWord();
        return {
            type: "kansas-city-standard",
            length: length,
            pause: io.readWord(),
            pilotPulse: io.readWord(),
            pilotPulses: io.readWord(),
            zeroPulse: io.readWord(),
            onePulse: io.readWord(),
            bitConfig: io.readByte(),
            byteConfig: io.readByte(),
            data: io.readBytes(length - 12)
        };
    };

    return blockReaders;

}

