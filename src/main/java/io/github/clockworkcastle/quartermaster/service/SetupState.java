package io.github.clockworkcastle.quartermaster.service;

import java.util.List;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import io.github.clockworkcastle.quartermaster.model.ReadyCheck;

/**
 * Whether the app is set up: a storage location chosen, every API key saved and every ReadyCheck of the app's ready.
 * Until then its pages go to Setup.
 */
@Service("localAppSetupState")
public class SetupState {

    private final StorageService storage;
    private final ApiKeys keys;
    private final List<ReadyCheck> checks;

    @Autowired
    public SetupState(StorageService storage, ApiKeys keys, ObjectProvider<ReadyCheck> checks) {
        this(storage, keys, checks.orderedStream().toList());
    }

    public SetupState(StorageService storage, ApiKeys keys, List<ReadyCheck> checks) {
        this.storage = storage;
        this.keys = keys;
        this.checks = checks;
    }

    public boolean ready() {
        return storage.chosen() && keys.allSet() && checks.stream().allMatch(ReadyCheck::ready);
    }
}
