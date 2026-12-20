#import <Cocoa/Cocoa.h>
#import <Sparkle/Sparkle.h>
#import <Security/Security.h>
#import <stdatomic.h>
#import <PDFKit/PDFKit.h>

static atomic_int updateState; // 0 unavailable, 1 checking, 2 downloading, 3 staged, 4 current, 5 error, 6 installing
static BOOL installationIdle = NO;
static void (^pendingInstallation)(void);
static BOOL installationRequested = NO;
static void installWhenIdle(void) {
    if (!installationIdle || pendingInstallation == nil || installationRequested) return;
    installationRequested = YES;
    dispatch_async(dispatch_get_main_queue(), ^{
        if (!installationIdle) { installationRequested = NO; return; }
        atomic_store(&updateState, 6);
#ifdef BRIX_NATIVE_TEST
        if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_AUTOMATIC_INSTALL\n");
#endif
        pendingInstallation();
    });
}

// The standard controller always targets NSBundle.mainBundle. No caller can
// supply an alternate application, executable, script, or destination path.
@interface BrixUpdateDelegate : NSObject <SPUUpdaterDelegate>
@end
@implementation BrixUpdateDelegate
- (BOOL)updater:(SPUUpdater *)instance mayPerformUpdateCheck:(SPUUpdateCheck)check error:(NSError * __autoreleasing *)error {
    atomic_store(&updateState, 1);
    return YES;
}
- (void)updater:(SPUUpdater *)instance didFindValidUpdate:(SUAppcastItem *)item {
    atomic_store(&updateState, 2);
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_FOUND %s\n",item.versionString.UTF8String);
#endif
}
- (void)updater:(SPUUpdater *)instance didDownloadUpdate:(SUAppcastItem *)item {
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_DOWNLOADED %s\n",item.versionString.UTF8String);
#endif
}
- (BOOL)updater:(SPUUpdater *)instance willInstallUpdateOnQuit:(SUAppcastItem *)item immediateInstallationBlock:(void (^)(void))install {
    pendingInstallation = [install copy];
    atomic_store(&updateState, 3);
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_VERIFIED_AND_STAGED %s idle=%d\n",item.versionString.UTF8String,installationIdle);
#endif
    installWhenIdle();
    return YES; // Sparkle also installs on normal quit while documents remain open.
}
- (void)updater:(SPUUpdater *)instance didAbortWithError:(NSError *)error {
    pendingInstallation = nil; installationRequested = NO;
    if(error.code == SUNoUpdateError) atomic_store(&updateState, 4);
    else { atomic_store(&updateState, 5); NSLog(@"Brix automatic update failed: %@", error.localizedDescription); }
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_ERROR %s\n",error.description.UTF8String);
#endif
}
- (void)updater:(SPUUpdater *)instance willScheduleUpdateCheckAfterDelay:(NSTimeInterval)delay {
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_NEXT_CHECK %.0f\n",delay);
#endif
}
- (void)updater:(SPUUpdater *)instance didFinishUpdateCycleForUpdateCheck:(SPUUpdateCheck)check error:(NSError *)error {
    if(error == nil && pendingInstallation == nil) atomic_store(&updateState, 4);
}

- (NSString *)feedURLStringForUpdater:(SPUUpdater *)updater {
    (void)updater;
#if defined(__arm64__)
    return @"https://brix-office-updates.devfox.workers.dev/appcast.xml?arch=aarch64";
#else
    return @"https://brix-office-updates.devfox.workers.dev/appcast.xml?arch=x86_64";
#endif
}
@end

static SPUUpdater *updater;
static BrixUpdateDelegate *delegate;

int brix_updater_start(void) {
    NSCAssert([NSThread isMainThread], @"Updater requires the main thread");
    if (updater != nil) return 1;
    // Ad-hoc signatures have no Team ID. Hardened Runtime correctly refuses
    // their external framework; keep browsing available and never disable
    // library validation to work around missing distribution credentials.
    SecCodeRef code = NULL;
    CFDictionaryRef information = NULL;
    if (SecCodeCopySelf(kSecCSDefaultFlags, &code) != errSecSuccess) return 0;
    OSStatus status = SecCodeCopySigningInformation(code, kSecCSSigningInformation, &information);
    CFRelease(code);
    NSDictionary *signing = CFBridgingRelease(information);
    if (status != errSecSuccess || signing[(__bridge NSString *)kSecCodeInfoTeamIdentifier] == nil) return 0;
    NSString *path = [[NSBundle mainBundle].privateFrameworksPath stringByAppendingPathComponent:@"Sparkle.framework"];
    NSError *error = nil;
    if (![[NSBundle bundleWithPath:path] loadAndReturnError:&error]) {
        NSLog(@"Brix update framework unavailable: %@", error.localizedDescription);
        return 0;
    }
    Class updaterClass = NSClassFromString(@"SPUUpdater");
    Class driverClass = NSClassFromString(@"SPUStandardUserDriver");
    if (updaterClass == Nil || driverClass == Nil) return 0;

    NSBundle *host = NSBundle.mainBundle;
    SPUStandardUserDriver *driver = [[driverClass alloc] initWithHostBundle:host delegate:nil];
    delegate = [BrixUpdateDelegate new];
    SPUUpdater *candidate = [[updaterClass alloc] initWithHostBundle:host applicationBundle:host userDriver:driver delegate:delegate];
    BOOL uiTest = NO;
#ifdef BRIX_NATIVE_TEST
    uiTest = getenv("BRIX_OFFICE_NATIVE_SMOKE") != NULL && getenv("BRIX_OFFICE_UPDATE_PROBE") == NULL;
#endif
    if (!uiTest) {
        // The product's explicit automatic-update policy also repairs old disabled defaults.
        candidate.automaticallyChecksForUpdates = YES;
        candidate.automaticallyDownloadsUpdates = YES;
        candidate.updateCheckInterval = 43200;
    }
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))candidate.httpHeaders=@{@"X-Brix-Release-Verification":@"1"};
#endif
    if (![candidate startUpdater:&error]) {
        NSLog(@"Brix updater could not start: %@", error.localizedDescription);
        return 0;
    }
    updater = candidate;
    if (!uiTest && updater.automaticallyChecksForUpdates) {
        atomic_store(&updateState, 1);
        [updater checkForUpdatesInBackground];
    }
#ifdef BRIX_NATIVE_TEST
    if(getenv("BRIX_OFFICE_UPDATE_PROBE"))fprintf(stderr,"OFFICE_UPDATE_AUTOMATIC checks=%d downloads=%d interval=%.0f\n",updater.automaticallyChecksForUpdates,updater.automaticallyDownloadsUpdates,updater.updateCheckInterval);
#endif
    return 1;
}

void brix_updater_set_idle(int idle) {
    NSCAssert([NSThread isMainThread], @"Updater requires the main thread");
    installationIdle = idle != 0;
    if (!installationIdle) installationRequested = NO;
    installWhenIdle();
}
int brix_updater_status(void) { return atomic_load(&updateState); }

// PDF data stays in memory. No document is written to a temporary/public file.
int brix_print_document(const unsigned char *bytes, size_t length) {
    NSCAssert([NSThread isMainThread], @"Printing requires the main thread");
    @try {
        PDFDocument *document=[[PDFDocument alloc] initWithData:[NSData dataWithBytes:bytes length:length]];
        if(document == nil || document.pageCount == 0 || document.pageCount > 2000)return -1;
        NSPrintInfo *info=[NSPrintInfo.sharedPrintInfo copy];
        NSPrintOperation *operation=[document printOperationForPrintInfo:info scalingMode:kPDFPrintPageScaleDownToFit autoRotate:YES];
        if(operation == nil)return -1;
        operation.jobTitle=@"Brix Office";
        operation.showsPrintPanel=YES;operation.showsProgressPanel=YES;
#ifdef BRIX_NATIVE_TEST
        if(getenv("BRIX_OFFICE_PRINT_PROBE")){fprintf(stderr,"OFFICE_NATIVE_PRINT_READY pages=%lu\n",(unsigned long)document.pageCount);return (int)document.pageCount;}
#endif
        [operation runOperation]; // Cancel is a normal outcome, not an error report.
        return (int)document.pageCount;
    } @catch(NSException *exception) { return -1; }
}

int brix_updater_check(void) {
    NSCAssert([NSThread isMainThread], @"Updater requires the main thread");
    if (!updater.canCheckForUpdates) return 0;
    [updater checkForUpdates];
    return 1;
}

// Cocoa coordinates safe replacement of a user-selected file without granting
// the application write access to its parent directory.
int brix_write_document(const char *path, const unsigned char *bytes, size_t length, char *message, size_t capacity) {
    @autoreleasepool {
        NSString *name = [[NSString alloc] initWithUTF8String:path];
        if (name == nil) return 0;
        NSURL *url = [NSURL fileURLWithPath:name];
        NSData *data = [NSData dataWithBytesNoCopy:(void *)bytes length:length freeWhenDone:NO];
        __block NSError *writeError = nil;
        NSError *coordinateError = nil;
        __block BOOL saved = NO;
        NSFileCoordinator *coordinator = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
        [coordinator coordinateWritingItemAtURL:url options:NSFileCoordinatorWritingForReplacing error:&coordinateError byAccessor:^(NSURL *target) {
            saved = [data writeToURL:target options:NSDataWritingAtomic error:&writeError];
        }];
        if (!saved && message != NULL && capacity > 0) {
            NSString *detail = (writeError ?: coordinateError).localizedDescription ?: @"Dosya kaydedilemedi.";
            snprintf(message, capacity, "%s", detail.UTF8String);
        }
        return saved ? 1 : 0;
    }
}

#ifdef BRIX_NATIVE_TEST
#import <WebKit/WebKit.h>
// Used only by the debug app to record its own rendered view for verification.
void brix_debug_snapshot(void *pointer) {
    id view=(__bridge id)pointer;
    [view takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *image,NSError *error) {
        if(error||image==nil){NSLog(@"Office snapshot failed: %@",error);return;}
        NSBitmapImageRep *rep=[NSBitmapImageRep imageRepWithData:image.TIFFRepresentation];
        NSString *path=[NSTemporaryDirectory() stringByAppendingPathComponent:@"BrixOffice-native.png"];
        NSError *failure=nil;
        BOOL saved=[[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path options:NSDataWritingAtomic error:&failure];
        if(saved){
            fprintf(stderr,"OFFICE_NATIVE_SNAPSHOT %s\n",path.UTF8String);
            if(getenv("BRIX_OFFICE_NATIVE_SMOKE")!=NULL){
                NSData *png=[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
                fprintf(stdout,"OFFICE_NATIVE_IMAGE %s\n",[png base64EncodedStringWithOptions:0].UTF8String);fflush(stdout);
            }
        }
        else NSLog(@"Office snapshot write failed: %@",failure);
    }];
}

#endif
