package com.phucusk20.spark;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(SparkLink.class);
        super.onCreate(state);
    }
}
