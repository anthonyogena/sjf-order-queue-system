package com.example.sjf_order_queue_system.entity.enums;

public enum JobCategory {
    DOCUMENT_PRINT("Document Print"),
    PHOTO_BATCH("Photo Batch"),
    THREE_D_PRINT("3D Print"),
    CNC_MILLING("CNC Milling");

    private final String displayName;

    JobCategory(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }
}
